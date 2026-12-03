import pool from '../config/db.js';
import { randomInt } from 'node:crypto';

import {
  ACHIEVEMENTS,
  COLLECTION_RARITIES,
  CHEST_RATES,
  getAchievement,
} from '../utils/achievementRules.js';

// Lấy bộ sưu tập thẻ hiếm
const getCollection = async (db, userId) => {
  const [rows] = await db.execute(
    `SELECT ui.card_id, ui.star_level
     FROM user_inventory ui
     INNER JOIN cards c ON c.id = ui.card_id
     WHERE ui.user_id = ?
       AND ui.quantity > 0
       AND c.rarity IN (?, ?, ?)`,
    [userId, ...COLLECTION_RARITIES]
  );

  return rows;
};

// Tính tiến độ thành tựu
const calculateProgress = (collection, achievement) => {
  return collection.filter(
    (card) => Number(card.star_level) >= achievement.minStar
  ).length;
};

// Khóa tài khoản trong transaction
const lockUser = async (connection, userId) => {
  const [rows] = await connection.execute(
    'SELECT id FROM users WHERE id = ? FOR UPDATE',
    [userId]
  );

  return rows.length > 0;
};

// Random thẻ theo tỷ lệ hộp quà
const rollRewardCard = (cards, chest) => {
  const rates = CHEST_RATES[chest];

  const available = Object.entries(rates)
    .map(([rarity, weight]) => ({
      rarity,
      weight,
      cards: cards.filter((card) => card.rarity === rarity),
    }))
    .filter(
      (group) => group.weight > 0 && group.cards.length > 0
    );

  if (!available.length) {
    throw new Error('NO_REWARD_CARDS');
  }

  const total = available.reduce(
    (sum, group) => sum + group.weight,
    0
  );

  let roll = randomInt(total);

  for (const group of available) {
    if (roll < group.weight) {
      return group.cards[randomInt(group.cards.length)];
    }

    roll -= group.weight;
  }

  throw new Error('INVALID_REWARD_ROLL');
};

// 1. Lấy danh sách thành tựu
export const getUserAchievements = async (req, res) => {
  try {
    const userId = req.user.id;

    const collection = await getCollection(pool, userId);

    const [claimedRows] = await pool.execute(
      `SELECT achievement_key, claimed_at, opened_at,
              reward_results
       FROM user_achievements
       WHERE user_id = ?`,
      [userId]
    );

    const claimedMap = new Map(
      claimedRows.map((row) => [row.achievement_key, row])
    );

    const achievements = ACHIEVEMENTS.map((achievement) => {
      const progress = calculateProgress(
        collection,
        achievement
      );

      const record = claimedMap.get(achievement.key);

      let status = 'locked';

      if (record?.opened_at) {
        status = 'opened';
      } else if (record) {
        status = 'claimed';
      } else if (progress >= achievement.target) {
        status = 'available';
      }

      return {
        ...achievement,
        progress: Math.min(progress, achievement.target),
        status,
        rewardResults: record?.reward_results ?? null,
      };
    });

    return res.status(200).json({
      achievements,
    });
  } catch (error) {
    console.error('Get Achievements Error:', error);

    return res.status(500).json({
      message: 'Không thể tải danh sách thành tựu.',
    });
  }
};

// 2. Nhận hộp quà thành tựu
export const claimAchievement = async (req, res) => {
  let connection;

  try {
    const userId = req.user.id;
    const { achievementKey } = req.params;

    const achievement = getAchievement(achievementKey);

    if (!achievement) {
      return res.status(404).json({
        message: 'Thành tựu không tồn tại.',
      });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    if (!(await lockUser(connection, userId))) {
      await connection.rollback();

      return res.status(404).json({
        message: 'Người chơi không tồn tại.',
      });
    }

    const [existing] = await connection.execute(
      `SELECT id
       FROM user_achievements
       WHERE user_id = ?
         AND achievement_key = ?
       FOR UPDATE`,
      [userId, achievementKey]
    );

    if (existing.length > 0) {
      await connection.rollback();

      return res.status(409).json({
        message: 'Bạn đã nhận thành tựu này.',
      });
    }

    const collection = await getCollection(
      connection,
      userId
    );

    const progress = calculateProgress(
      collection,
      achievement
    );

    if (progress < achievement.target) {
      await connection.rollback();

      return res.status(400).json({
        message: 'Bạn chưa hoàn thành thành tựu.',
      });
    }

    await connection.execute(
      `INSERT INTO user_achievements
        (user_id, achievement_key)
       VALUES (?, ?)`,
      [userId, achievementKey]
    );

    await connection.commit();

    return res.status(200).json({
      message: 'Nhận hộp quà thành công!',
      achievementKey,
      chest: achievement.chest,
      status: 'claimed',
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error('Claim Achievement Error:', error);

    return res.status(500).json({
      message: 'Không thể nhận thành tựu.',
    });
  } finally {
    connection?.release();
  }
};

// 3. Mở hộp quà thành tựu
export const openAchievementChest = async (req, res) => {
  let connection;

  try {
    const userId = req.user.id;
    const { achievementKey } = req.params;

    const achievement = getAchievement(achievementKey);

    if (!achievement) {
      return res.status(404).json({
        message: 'Hộp quà không tồn tại.',
      });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    if (!(await lockUser(connection, userId))) {
      await connection.rollback();

      return res.status(404).json({
        message: 'Người chơi không tồn tại.',
      });
    }

    const [records] = await connection.execute(
      `SELECT id, opened_at
       FROM user_achievements
       WHERE user_id = ?
         AND achievement_key = ?
       FOR UPDATE`,
      [userId, achievementKey]
    );

    if (!records.length) {
      await connection.rollback();

      return res.status(400).json({
        message: 'Bạn chưa nhận hộp quà này.',
      });
    }

    if (records[0].opened_at) {
      await connection.rollback();

      return res.status(409).json({
        message: 'Hộp quà đã được mở.',
      });
    }

    const [cards] = await connection.execute(
      `SELECT id, name, title, rarity, element,
              base_atk, base_def, image_url
       FROM cards
       WHERE is_active = 1
         AND rarity != 'Secret'`
    );

    const rewards = [];

    for (let i = 0; i < achievement.cardCount; i++) {
      const card = rollRewardCard(
        cards,
        achievement.chest
      );

      rewards.push(card);

      await connection.execute(
        `INSERT INTO user_inventory
          (user_id, card_id, quantity, star_level)
         VALUES (?, ?, 1, 1)
         ON DUPLICATE KEY UPDATE
           quantity = quantity + 1`,
        [userId, card.id]
      );
    }

    await connection.execute(
      `UPDATE users
       SET gems = gems + ?
       WHERE id = ?`,
      [achievement.gems, userId]
    );

    await connection.execute(
      `UPDATE user_achievements
       SET opened_at = CURRENT_TIMESTAMP,
           reward_results = ?
       WHERE id = ?`,
      [
        JSON.stringify({
          gems: achievement.gems,
          cards: rewards,
        }),
        records[0].id,
      ]
    );

    const [users] = await connection.execute(
      'SELECT gems FROM users WHERE id = ?',
      [userId]
    );

    await connection.commit();

    return res.status(200).json({
      message: 'Mở hộp quà thành công!',
      achievementKey,
      chest: achievement.chest,
      status: 'opened',

      rewards: {
        gems: achievement.gems,
        cards: rewards,
      },

      remainingGems: users[0].gems,
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error('Open Achievement Chest Error:', error);

    return res.status(500).json({
      message: 'Không thể mở hộp quà.',
    });
  } finally {
    connection?.release();
  }
};
