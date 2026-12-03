// File: backend/controllers/gachaController.js
import crypto from 'crypto';
import pool from '../config/db.js';

const pickCardFromPool = (cardsOfRarity) => {
  if (!cardsOfRarity || cardsOfRarity.length === 0) return null;
  const totalCardWeight = cardsOfRarity.reduce(
    (sum, card) => sum + Math.max(1, Number(card.effective_weight ?? card.weight) || 1),
    0
  );
  let randomValue = Math.random() * totalCardWeight;

  for (const card of cardsOfRarity) {
    const w = Math.max(1, Number(card.effective_weight ?? card.weight) || 1);
    if (randomValue < w) {
      return card;
    }
    randomValue -= w;
  }
  return cardsOfRarity[0];
};

const calcEffectiveLegendaryRate = (banner, nextPity) => {
  const configuredRate = Number(banner.rate_legendary);
  const baseRate = Number.isFinite(configuredRate)
    ? Math.max(0, Math.min(1, configuredRate))
    : 0.015;
  const hardLimit = Math.max(1, Number(banner.hard_pity_limit) || 90);
  const softStart = Math.max(0, Number(banner.soft_pity_start) || 0);

  if (nextPity >= hardLimit) {
    return { rate: 1, isHardPity: true, isSoftPity: false };
  }

  if (softStart > 0 && nextPity >= softStart && hardLimit > softStart) {
    const progress = (nextPity - softStart + 1) / (hardLimit - softStart + 1);
    const rampedRate = Math.min(1, baseRate + (1 - baseRate) * progress);
    return { rate: rampedRate, isHardPity: false, isSoftPity: true };
  }

  return { rate: baseRate, isHardPity: false, isSoftPity: false };
};

const rollNonLegendaryRarity = (banner) => {
  const configuredWeight = (value, fallback) => {
    const weight = Number(value);
    return Number.isFinite(weight) ? Math.max(0, weight) : fallback;
  };
  const weights = [
    { rarity: 'Epic', weight: configuredWeight(banner.rate_epic, 0.085) },
    { rarity: 'Rare', weight: configuredWeight(banner.rate_rare, 0.3) },
    { rarity: 'Common', weight: configuredWeight(banner.rate_common, 0.6) },
  ];

  const totalWeight = weights.reduce((sum, item) => sum + item.weight, 0);
  if (totalWeight <= 0) return 'Common';

  let randomValue = Math.random() * totalWeight;
  for (const item of weights) {
    if (randomValue < item.weight) {
      return item.rarity;
    }
    randomValue -= item.weight;
  }
  return 'Common';
};

export const getGachaBanners = async (req, res) => {
  try {
    const userId = Number(req.params.userId);
    if (!userId) {
      return res.status(400).json({ message: 'Tài khoản người dùng không hợp lệ.' });
    }

    const [bannerRows] = await pool.execute(
      `SELECT
         b.*,
         fc.id AS fc_id,
         fc.name AS fc_name,
         fc.title AS fc_title,
         fc.rarity AS fc_rarity,
         fc.element AS fc_element,
         fc.base_atk AS fc_base_atk,
         fc.base_def AS fc_base_def,
         fc.image_url AS fc_image_url
       FROM gacha_banners b
       LEFT JOIN cards fc ON b.featured_card_id = fc.id
       WHERE b.is_active = 1
         AND b.status = 'ACTIVE'
         AND (b.start_at IS NULL OR b.start_at <= NOW())
         AND (b.end_at IS NULL OR b.end_at >= NOW())
       ORDER BY b.sort_order ASC, b.id ASC`
    );

    if (bannerRows.length === 0) {
      return res.status(200).json({ banners: [] });
    }

    const bannerIds = bannerRows.map((b) => b.id);
    const placeholders = bannerIds.map(() => '?').join(', ');

    const [poolRows] = await pool.execute(
      `SELECT
         bp.banner_id,
         bp.is_rate_up,
         COALESCE(bp.weight_override, c.weight) AS effective_weight,
         c.id,
         c.name,
         c.title,
         c.rarity,
         c.element,
         c.base_atk,
         c.base_def,
         c.image_url
       FROM gacha_banner_pool bp
       INNER JOIN cards c ON bp.card_id = c.id
       WHERE bp.banner_id IN (${placeholders})
         AND c.is_active = 1
       ORDER BY bp.is_rate_up DESC, FIELD(c.rarity, 'Legendary', 'Epic', 'Rare', 'Common'), c.id ASC`,
      bannerIds
    );

    const [pityRows] = await pool.execute(
      `SELECT pity_group, pity_count, epic_pity_count, guaranteed_rate_up
       FROM user_pity_state
       WHERE user_id = ?`,
      [userId]
    );

    const [progressRows] = await pool.execute(
      `SELECT banner_id, total_rolls, legendary_hits
       FROM user_banner_progress
       WHERE user_id = ?`,
      [userId]
    );

    const poolByBanner = new Map();
    for (const row of poolRows) {
      if (!poolByBanner.has(row.banner_id)) {
        poolByBanner.set(row.banner_id, []);
      }
      poolByBanner.get(row.banner_id).push({
        id: row.id,
        name: row.name,
        title: row.title,
        rarity: row.rarity,
        element: row.element,
        base_atk: row.base_atk,
        base_def: row.base_def,
        image_url: row.image_url,
        is_rate_up: Boolean(row.is_rate_up),
      });
    }

    const pityByGroup = new Map(pityRows.map((p) => [p.pity_group, p]));
    const progressByBanner = new Map(progressRows.map((p) => [p.banner_id, p]));

    const banners = bannerRows.map((b) => {
      const pityRow = pityByGroup.get(b.pity_group) || {
        pity_count: 0,
        epic_pity_count: 0,
        guaranteed_rate_up: 0,
      };
      const progRow = progressByBanner.get(b.id) || {
        total_rolls: 0,
        legendary_hits: 0,
      };

      const maxRolls = b.max_rolls_per_user !== null ? Number(b.max_rolls_per_user) : null;
      const totalRolls = Number(progRow.total_rolls) || 0;
      const remainingRolls = maxRolls !== null ? Math.max(0, maxRolls - totalRolls) : null;
      const isClosed = maxRolls !== null && remainingRolls <= 0;

      const pityCount = Number(pityRow.pity_count) || 0;
      const hardPityLimit = Number(b.hard_pity_limit) || 90;
      const softPityStart = Number(b.soft_pity_start) || 0;

      return {
        id: b.id,
        code: b.code,
        name: b.name,
        subtitle: b.subtitle,
        description: b.description,
        banner_type: b.banner_type,
        pity_group: b.pity_group,
        image_url: b.image_url || b.fc_image_url || null,
        cost_per_roll: Number(b.cost_per_roll),
        discount_percent: Number(b.discount_percent) || 0,
        soft_pity_start: softPityStart,
        hard_pity_limit: hardPityLimit,
        epic_pity_limit: Number.isFinite(Number(b.epic_pity_limit))
          ? Number(b.epic_pity_limit)
          : 10,
        rate_up_chance: Number(b.rate_up_chance) || 0,
        rates: {
          Legendary: Number(b.rate_legendary),
          Epic: Number(b.rate_epic),
          Rare: Number(b.rate_rare),
          Common: Number(b.rate_common),
        },
        max_rolls_per_user: maxRolls,
        start_at: b.start_at,
        end_at: b.end_at,
        featured_card: b.fc_id
          ? {
              id: b.fc_id,
              name: b.fc_name,
              title: b.fc_title,
              rarity: b.fc_rarity,
              element: b.fc_element,
              base_atk: b.fc_base_atk,
              base_def: b.fc_base_def,
              image_url: b.fc_image_url,
            }
          : null,
        pity: {
          pity_count: pityCount,
          epic_pity_count: Number(pityRow.epic_pity_count) || 0,
          guaranteed_rate_up: Boolean(pityRow.guaranteed_rate_up),
          pulls_to_hard_pity: Math.max(1, hardPityLimit - pityCount),
          is_in_soft_pity: softPityStart > 0 && pityCount + 1 >= softPityStart,
        },
        progress: {
          total_rolls: totalRolls,
          legendary_hits: Number(progRow.legendary_hits) || 0,
          remaining_rolls: remainingRolls,
          is_closed: isClosed,
        },
        pool: poolByBanner.get(b.id) || [],
      };
    });

    return res.status(200).json({ banners });
  } catch (error) {
    console.error('Get Gacha Banners Error:', error);
    return res.status(500).json({ message: 'Lỗi khi tải danh sách cổng triệu hồi.' });
  }
};

export const rollGacha = async (req, res) => {
  const { userId, pullCount, bannerId } = req.body;
  const count = Number(pullCount);

  if (!userId || (count !== 1 && count !== 10)) {
    return res.status(400).json({
      message: 'Yêu cầu quay không hợp lệ (Chỉ hỗ trợ quay x1 hoặc x10).',
    });
  }

  const connection = await pool.getConnection();
  let calculatedCost = 0;
  let rollLimitErrorMsg = '';

  try {
    await connection.beginTransaction();

    // 1. Lấy cấu hình Banner (nếu không truyền bannerId thì lấy Banner LIMITED đầu tiên)
    let bannerRows = [];
    if (bannerId) {
      [bannerRows] = await connection.execute(
        `SELECT *
         FROM gacha_banners
         WHERE id = ?
           AND is_active = 1
           AND status = 'ACTIVE'
           AND (start_at IS NULL OR start_at <= NOW())
           AND (end_at IS NULL OR end_at >= NOW())
         LIMIT 1`,
        [Number(bannerId)]
      );
    } else {
      [bannerRows] = await connection.execute(
        `SELECT *
         FROM gacha_banners
         WHERE is_active = 1
           AND status = 'ACTIVE'
           AND (start_at IS NULL OR start_at <= NOW())
           AND (end_at IS NULL OR end_at >= NOW())
         ORDER BY FIELD(banner_type, 'LIMITED', 'STANDARD', 'BEGINNER', 'ELEMENTAL'), sort_order ASC, id ASC
         LIMIT 1`
      );
    }

    if (bannerRows.length === 0) {
      throw new Error('BANNER_NOT_FOUND');
    }

    const banner = bannerRows[0];
    const costPerRoll = Math.max(0, Number(banner.cost_per_roll) || 160);
    const totalCost = count * costPerRoll;
    calculatedCost = totalCost;

    // 2. Khóa dòng user (FOR UPDATE) để tránh gian lận bấm nhiều tab cùng lúc
    const [userRows] = await connection.execute(
      'SELECT id, username, gems, pity_count FROM users WHERE id = ? FOR UPDATE',
      [userId]
    );

    if (userRows.length === 0) {
      throw new Error('USER_NOT_FOUND');
    }

    const user = userRows[0];

    if (user.gems < totalCost) {
      throw new Error('INSUFFICIENT_GEMS');
    }

    // 3. Khóa & kiểm tra tiến độ lượt quay của Banner (phục vụ Banner Tân thủ 30 lượt)
    await connection.execute(
      `INSERT IGNORE INTO user_banner_progress (user_id, banner_id, total_rolls, legendary_hits)
       VALUES (?, ?, 0, 0)`,
      [userId, banner.id]
    );

    const [progressRows] = await connection.execute(
      `SELECT total_rolls, legendary_hits
       FROM user_banner_progress
       WHERE user_id = ? AND banner_id = ?
       FOR UPDATE`,
      [userId, banner.id]
    );

    let currentTotalRolls = Number(progressRows[0]?.total_rolls) || 0;
    let currentLegendaryHits = Number(progressRows[0]?.legendary_hits) || 0;
    const maxRolls = banner.max_rolls_per_user !== null ? Number(banner.max_rolls_per_user) : null;

    if (maxRolls !== null) {
      const remaining = Math.max(0, maxRolls - currentTotalRolls);
      if (remaining <= 0) {
        rollLimitErrorMsg = `Cổng "${banner.name}" đã đóng sau khi đạt giới hạn ${maxRolls} lượt quay.`;
        throw new Error('BANNER_LIMIT_REACHED');
      }
      if (count > remaining) {
        rollLimitErrorMsg = `Cổng "${banner.name}" chỉ còn ${remaining} lượt quay, không thể triệu hồi x${count}.`;
        throw new Error('BANNER_LIMIT_REACHED');
      }
    }

    // 4. Khóa & đọc trạng thái Pity dùng chung theo pity_group
    const initialPity = banner.pity_group === 'LIMITED' ? Math.max(0, Number(user.pity_count) || 0) : 0;
    await connection.execute(
      `INSERT IGNORE INTO user_pity_state (user_id, pity_group, pity_count, epic_pity_count, guaranteed_rate_up)
       VALUES (?, ?, ?, 0, 0)`,
      [userId, banner.pity_group, initialPity]
    );

    const [pityRows] = await connection.execute(
      `SELECT pity_count, epic_pity_count, guaranteed_rate_up
       FROM user_pity_state
       WHERE user_id = ? AND pity_group = ?
       FOR UPDATE`,
      [userId, banner.pity_group]
    );

    let currentPity = Number(pityRows[0]?.pity_count) || 0;
    let currentEpicPity = Number(pityRows[0]?.epic_pity_count) || 0;
    let guaranteedRateUp = Number(pityRows[0]?.guaranteed_rate_up) ? 1 : 0;

    // 5. Lấy Pool thẻ bài riêng của Banner từ DB
    const [poolCards] = await connection.execute(
      `SELECT
         c.id, c.name, c.title, c.rarity, c.element, c.weight, c.base_atk, c.base_def, c.image_url,
         bp.is_rate_up,
         COALESCE(bp.weight_override, c.weight) AS effective_weight
       FROM gacha_banner_pool bp
       INNER JOIN cards c ON bp.card_id = c.id
       WHERE bp.banner_id = ?
         AND c.is_active = 1
         AND c.rarity IN ('Legendary', 'Epic', 'Rare', 'Common')`,
      [banner.id]
    );

    if (poolCards.length === 0) {
      throw new Error('EMPTY_BANNER_POOL');
    }

    const cardPools = {
      Legendary: poolCards.filter((c) => c.rarity === 'Legendary'),
      Epic: poolCards.filter((c) => c.rarity === 'Epic'),
      Rare: poolCards.filter((c) => c.rarity === 'Rare'),
      Common: poolCards.filter((c) => c.rarity === 'Common'),
    };

    const rateUpLegendaries = cardPools.Legendary.filter((c) => Boolean(c.is_rate_up));
    const offBannerLegendaries = cardPools.Legendary.filter((c) => !c.is_rate_up);

    // 6. Vòng lặp triệu hồi x1 hoặc x10 (Soft Pity + Hard Pity + Epic Pity 10 + 50/50 Guaranteed)
    const hardLimit = Math.max(1, Number(banner.hard_pity_limit) || 90);
    const configuredEpicLimit = Number(banner.epic_pity_limit);
    const epicLimit = Number.isFinite(configuredEpicLimit) ? Math.max(0, configuredEpicLimit) : 10;
    const rateUpChance = Math.max(0, Math.min(1, Number(banner.rate_up_chance) || 0));
    const pulledCards = [];

    for (let i = 0; i < count; i += 1) {
      currentPity += 1;
      currentEpicPity += 1;
      currentTotalRolls += 1;

      const { rate: effectiveLegRate, isHardPity, isSoftPity } = calcEffectiveLegendaryRate(
        banner,
        currentPity
      );

      let selectedRarity = '';
      let isPityTriggered = false;
      let isSoftPityTriggered = false;
      let isEpicPityTriggered = false;

      if (cardPools.Legendary.length > 0 && (isHardPity || Math.random() < effectiveLegRate)) {
        selectedRarity = 'Legendary';
        isPityTriggered = isHardPity;
        isSoftPityTriggered = isSoftPity;
      } else if (cardPools.Epic.length > 0 && epicLimit > 0 && currentEpicPity >= epicLimit) {
        selectedRarity = 'Epic';
        isEpicPityTriggered = true;
      } else {
        selectedRarity = rollNonLegendaryRarity(banner);
        if (!cardPools[selectedRarity] || cardPools[selectedRarity].length === 0) {
          selectedRarity = ['Common', 'Rare', 'Epic', 'Legendary'].find(
            (r) => cardPools[r].length > 0
          );
        }
      }

      const pityAtPull = currentPity;
      let selectedCard = null;
      let isRateUpHit = false;
      let lostFiftyFifty = false;
      let wasGuaranteed = false;

      if (selectedRarity === 'Legendary') {
        currentPity = 0;
        currentEpicPity = 0;
        currentLegendaryHits += 1;

        if (rateUpLegendaries.length > 0 && rateUpChance > 0) {
          if (guaranteedRateUp === 1) {
            selectedCard = pickCardFromPool(rateUpLegendaries);
            guaranteedRateUp = 0;
            isRateUpHit = true;
            wasGuaranteed = true;
          } else if (Math.random() < rateUpChance || offBannerLegendaries.length === 0) {
            selectedCard = pickCardFromPool(rateUpLegendaries);
            isRateUpHit = true;
          } else {
            selectedCard = pickCardFromPool(offBannerLegendaries);
            guaranteedRateUp = 1;
            lostFiftyFifty = true;
          }
        } else {
          selectedCard = pickCardFromPool(cardPools.Legendary);
        }
      } else {
        if (selectedRarity === 'Epic') {
          currentEpicPity = 0;
        }
        selectedCard = pickCardFromPool(cardPools[selectedRarity]);
      }

      pulledCards.push({
        id: selectedCard.id,
        name: selectedCard.name,
        title: selectedCard.title,
        rarity: selectedCard.rarity,
        element: selectedCard.element,
        base_atk: selectedCard.base_atk,
        base_def: selectedCard.base_def,
        image_url: selectedCard.image_url,
        pity_at_pull: pityAtPull,
        is_pity_triggered: isPityTriggered,
        is_soft_pity_triggered: isSoftPityTriggered,
        is_epic_pity_triggered: isEpicPityTriggered,
        is_rate_up_hit: isRateUpHit,
        lost_fifty_fifty: lostFiftyFifty,
        was_guaranteed: wasGuaranteed,
      });
    }

    // 7. Cập nhật Gems, Pity dùng chung theo nhóm và tiến độ Banner
    const updatedGems = user.gems - totalCost;
    const syncedUserPity = banner.pity_group === 'LIMITED' ? currentPity : user.pity_count;

    await connection.execute(
      'UPDATE users SET gems = ?, pity_count = ? WHERE id = ?',
      [updatedGems, syncedUserPity, userId]
    );

    await connection.execute(
      `UPDATE user_pity_state
       SET pity_count = ?, epic_pity_count = ?, guaranteed_rate_up = ?
       WHERE user_id = ? AND pity_group = ?`,
      [currentPity, currentEpicPity, guaranteedRateUp, userId, banner.pity_group]
    );

    await connection.execute(
      `UPDATE user_banner_progress
       SET total_rolls = ?, legendary_hits = ?
       WHERE user_id = ? AND banner_id = ?`,
      [currentTotalRolls, currentLegendaryHits, userId, banner.id]
    );

    // 8. Cập nhật Kho đồ & ghi lịch sử gắn banner_id
    const inventoryQuantityByCard = new Map();
    for (const pulled of pulledCards) {
      inventoryQuantityByCard.set(
        pulled.id,
        (inventoryQuantityByCard.get(pulled.id) || 0) + 1
      );
    }

    const inventoryValues = [];
    const inventoryParams = [];
    for (const [cardId, quantity] of inventoryQuantityByCard) {
      inventoryValues.push('(?, ?, ?)');
      inventoryParams.push(userId, cardId, quantity);
    }

    await connection.execute(
      `INSERT INTO user_inventory (user_id, card_id, quantity)
       VALUES ${inventoryValues.join(', ')}
       ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
      inventoryParams
    );

    const rollBatchId = crypto.randomUUID();
    const [gachaLog] = await connection.execute(
      `INSERT INTO gacha_logs (user_id, banner_id, roll_batch_id, roll_results)
       VALUES (?, ?, ?, ?)`,
      [
        userId,
        banner.id,
        rollBatchId,
        JSON.stringify(
          pulledCards.map((pulled) => ({
            item_id: pulled.id,
            rarity: pulled.rarity,
            pity_at_pull: pulled.pity_at_pull,
            is_pity_triggered: pulled.is_pity_triggered,
            is_soft_pity_triggered: pulled.is_soft_pity_triggered,
            is_rate_up_hit: pulled.is_rate_up_hit,
            lost_fifty_fifty: pulled.lost_fifty_fifty,
            was_guaranteed: pulled.was_guaranteed,
          }))
        ),
      ]
    );

    // 9. Lấy lại Inventory mới nhất
    const [updatedInventory] = await connection.execute(
      `SELECT c.id, c.name, c.title, c.rarity, c.element, c.base_atk, c.base_def, c.image_url, ui.quantity, ui.star_level
       FROM user_inventory ui
       INNER JOIN cards c ON ui.card_id = c.id
       WHERE ui.user_id = ?
       ORDER BY FIELD(c.rarity, 'Secret', 'Legendary', 'Epic', 'Rare', 'Common'), ui.quantity DESC`,
      [userId]
    );

    await connection.commit();

    const remainingRolls = maxRolls !== null ? Math.max(0, maxRolls - currentTotalRolls) : null;

    const legendaryCards = pulledCards
      .filter((pulled) => pulled.rarity === 'Legendary')
      .map((pulled) => ({
        cardName: pulled.name,
        pityAtPull: pulled.pity_at_pull,
      }));
    if (legendaryCards.length > 0) {
      try {
        const io = req.app.get('io');
        if (!io) {
          throw new Error('Socket.IO server is not available.');
        }

        const rolledAt = new Date().toISOString();
        io.emit('gacha:legendary-batch', {
          id: String(gachaLog.insertId),
          username: user.username,
          legendaryCards,
          rolledAt,
        });
      } catch (broadcastError) {
        console.error('Gacha Legendary Socket Broadcast Error:', broadcastError);
      }
    }

    return res.status(200).json({
      message: `Triệu hồi x${count} thành công tại ${banner.name}!`,
      bannerId: banner.id,
      bannerName: banner.name,
      pityGroup: banner.pity_group,
      results: pulledCards,
      bannerState: {
        banner_id: banner.id,
        pity_group: banner.pity_group,
        pity_count: currentPity,
        epic_pity_count: currentEpicPity,
        guaranteed_rate_up: Boolean(guaranteedRateUp),
        pulls_to_hard_pity: Math.max(1, hardLimit - currentPity),
        is_in_soft_pity:
          Number(banner.soft_pity_start) > 0 && currentPity + 1 >= Number(banner.soft_pity_start),
        total_rolls: currentTotalRolls,
        legendary_hits: currentLegendaryHits,
        remaining_rolls: remainingRolls,
        is_closed: maxRolls !== null && remainingRolls <= 0,
      },
      userState: {
        gems: updatedGems,
        pity_count: syncedUserPity,
      },
      inventory: updatedInventory,
    });
  } catch (error) {
    await connection.rollback();

    if (error.message === 'INSUFFICIENT_GEMS') {
      return res.status(400).json({
        message: `Không đủ Gems! Cần ${calculatedCost} Gems để thực hiện triệu hồi x${count}.`,
      });
    }
    if (error.message === 'USER_NOT_FOUND') {
      return res.status(404).json({ message: 'Không tìm thấy tài khoản người dùng.' });
    }
    if (error.message === 'BANNER_NOT_FOUND') {
      return res.status(404).json({ message: 'Cổng triệu hồi không tồn tại hoặc đã đóng.' });
    }
    if (error.message === 'BANNER_LIMIT_REACHED') {
      return res.status(400).json({ message: rollLimitErrorMsg });
    }
    if (error.message === 'EMPTY_BANNER_POOL') {
      return res.status(400).json({ message: 'Cổng triệu hồi hiện chưa có thẻ bài trong Pool.' });
    }

    console.error('Gacha Transaction Error:', error);
    return res.status(500).json({
      message: 'Giao dịch Gacha thất bại, dữ liệu đã được Rollback an toàn.',
    });
  } finally {
    connection.release();
  }
};

export const getRecentLegendaryRolls = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT
         gl.id,
         u.username,
         DATE_FORMAT(
           CONVERT_TZ(gl.pulled_at, '+00:00', '+07:00'),
           '%Y-%m-%dT%H:%i:%s+07:00'
         ) AS rolled_at,
         gl.roll_results
       FROM gacha_logs gl
       INNER JOIN users u ON u.id = gl.user_id
       WHERE JSON_CONTAINS(gl.roll_results, JSON_OBJECT('rarity', 'Legendary'))
       ORDER BY gl.pulled_at DESC, gl.id DESC
       LIMIT 100`
    );

    const events = [];
    for (const row of rows) {
      const results = typeof row.roll_results === 'string'
        ? JSON.parse(row.roll_results)
        : row.roll_results;
      const pulledCards = Array.isArray(results) ? results : [];

      const legendaryCards = pulledCards
        .filter((pulled) => pulled.rarity === 'Legendary')
        .map((pulled) => ({
          cardId: pulled.item_id,
          pityAtPull: pulled.pity_at_pull ?? null,
        }));

      if (legendaryCards.length === 0) continue;

      events.push({
        id: String(row.id),
        username: row.username,
        rolledAt: row.rolled_at,
        legendaryCards,
      });

      if (events.length === 10) break;
    }

    if (events.length > 0) {
      const cardIds = [...new Set(
        events.flatMap((event) => event.legendaryCards.map((card) => card.cardId))
      )];
      const placeholders = cardIds.map(() => '?').join(', ');
      const [cards] = await pool.execute(
        `SELECT id, name FROM cards WHERE id IN (${placeholders})`,
        cardIds
      );
      const cardNamesById = new Map(cards.map((card) => [card.id, card.name]));

      events.forEach((event) => {
        event.legendaryCards = event.legendaryCards.map((card) => ({
          cardName: cardNamesById.get(card.cardId) || `CARD #${card.cardId}`,
          pityAtPull: card.pityAtPull,
        }));
      });
    }

    return res.status(200).json({ events: events.reverse() });
  } catch (error) {
    console.error('Get Recent Legendary Rolls Error:', error);
    return res.status(500).json({ message: 'Lỗi khi tải thông báo Legendary gần đây.' });
  }
};

export const getGachaHistory = async (req, res) => {
  try {
    const userId = Number(req.params.userId);
    const requestedPage = Number(req.query.page);
    const page =
      Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    const pageSize = 10;
    const rawBannerId = req.query.filterId ?? req.query.bannerId;
    const filterBannerId =
      rawBannerId !== undefined && rawBannerId !== '' && rawBannerId !== 'all'
        ? Number(rawBannerId)
        : null;

    if (!userId || !Number.isSafeInteger(userId)) {
      return res.status(400).json({ message: 'Tài khoản người dùng không hợp lệ.' });
    }

    if (filterBannerId !== null && (!Number.isSafeInteger(filterBannerId) || filterBannerId <= 0)) {
      return res.status(400).json({ message: 'Cổng triệu hồi không hợp lệ.' });
    }

    const whereClause =
      filterBannerId !== null
        ? 'WHERE gl.user_id = ? AND gl.banner_id = ?'
        : 'WHERE gl.user_id = ?';
    const queryParams =
      filterBannerId !== null ? [userId, filterBannerId] : [userId];

    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM gacha_logs gl
       ${whereClause}`,
      queryParams
    );
    const total = Number(countRows[0]?.total) || 0;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const currentPage = Math.min(page, totalPages);
    const offset = (currentPage - 1) * pageSize;

    const [rows] = await pool.execute(
      `SELECT
         COALESCE(gl.roll_batch_id, CONCAT('legacy-', gl.id)) AS batch_id,
         gl.banner_id,
         gb.name AS banner_name,
         gb.banner_type,
         DATE_FORMAT(
           CONVERT_TZ(gl.pulled_at, '+00:00', '+07:00'),
           '%Y-%m-%dT%H:%i:%s+07:00'
         ) AS pulled_at,
         gl.roll_results
       FROM gacha_logs gl
       LEFT JOIN gacha_banners gb ON gl.banner_id = gb.id
       ${whereClause}
       ORDER BY gl.pulled_at DESC, gl.id DESC
       LIMIT ? OFFSET ?`,
      [...queryParams, pageSize, offset]
    );

    const parsedRows = rows.map((row) => {
      const results =
        typeof row.roll_results === 'string' ? JSON.parse(row.roll_results) : row.roll_results;
      return {
        row,
        pulledCards: Array.isArray(results) ? results : [],
      };
    });
    const cardIds = [
      ...new Set(
        parsedRows.flatMap(({ pulledCards }) =>
          pulledCards
            .map((result) => Number(result?.item_id))
            .filter((cardId) => Number.isSafeInteger(cardId) && cardId > 0)
        )
      ),
    ];
    const cardsById = new Map();

    if (cardIds.length > 0) {
      const placeholders = cardIds.map(() => '?').join(', ');
      const [cards] = await pool.execute(
        `SELECT id, name, title, rarity, element, base_atk, base_def, image_url
         FROM cards
         WHERE id IN (${placeholders})`,
        cardIds
      );
      cards.forEach((card) => cardsById.set(card.id, card));
    }

    const batches = parsedRows.map(({ row, pulledCards }) => ({
      id: row.batch_id,
      banner_id: row.banner_id,
      banner_name: row.banner_name || 'Cổng Triệu Hồi (Lịch sử cũ)',
      banner_type: row.banner_type || 'LEGACY',
      pulled_at: row.pulled_at,
      pull_count: pulledCards.length,
      cards: pulledCards.map((result) => {
        const cardId = Number(result?.item_id);
        const card = Number.isSafeInteger(cardId) ? cardsById.get(cardId) : null;

        return {
          ...(card || {
            id: result?.item_id,
            name: `CARD #${result?.item_id ?? '?'}`,
            title: 'Unknown card',
            rarity: result?.rarity,
          }),
          pity_at_pull: result?.pity_at_pull ?? null,
          is_pity_triggered: Boolean(result?.is_pity_triggered),
          is_soft_pity_triggered: Boolean(result?.is_soft_pity_triggered),
          is_rate_up_hit: Boolean(result?.is_rate_up_hit),
          lost_fifty_fifty: Boolean(result?.lost_fifty_fifty),
          was_guaranteed: Boolean(result?.was_guaranteed),
        };
      }),
    }));

    return res.status(200).json({
      history: batches,
      pagination: { page: currentPage, pageSize, total, totalPages },
    });
  } catch (error) {
    console.error('Get Gacha History Error:', error);
    return res.status(500).json({ message: 'Lỗi khi tải lịch sử triệu hồi.' });
  }
};
