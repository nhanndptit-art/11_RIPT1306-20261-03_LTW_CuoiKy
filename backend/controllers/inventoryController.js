import pool from '../config/db.js';

export const getUserInventory = async (req, res) => {
  try {
    const { userId } = req.params;

    const [rows] = await pool.execute(
      `SELECT c.id, c.name, c.title, c.rarity, c.element, c.base_atk, c.base_def, c.image_url, ui.quantity, ui.star_level
      FROM user_inventory ui
      INNER JOIN cards c ON ui.card_id = c.id
      WHERE ui.user_id = ?
      ORDER BY FIELD(c.rarity, 'Secret', 'Legendary', 'Epic', 'Rare', 'Common'), ui.quantity DESC`,
      [userId]
    );

    return res.status(200).json({ inventory: rows });
  } catch (error) {
    console.error('Get Inventory Error:', error);
    return res.status(500).json({ message: 'Lỗi khi tải kho thẻ bài.' });
  }
};


const MAX_STAR_LEVEL = 5;
const UPGRADE_COSTS = {
  Legendary: 1,
  Epic: 2,
  Rare: 3,
  Common: 4,
};

// Xác suất thành công theo cấp sao hiện tại
const UPGRADE_RATES = {
  1: 100,
  2: 75,
  3: 50,
  4: 25,
};

// mục 9 nâng cấp thẻ bài
export const upgradeCard = async (req, res) => {
  const userId = req.user.id;
  const { cardId } = req.body ?? {};

  if (!Number.isSafeInteger(cardId) || cardId <= 0) {
    return res.status(400).json({
      message: 'ID nhân vật không hợp lệ.',
    });
  }

  let connection;

  try {
    connection = await pool.getConnection();

    await connection.beginTransaction();

    const [rows] = await connection.execute(
      `SELECT c.id, c.name, c.title, c.rarity,
              c.element, c.base_atk, c.base_def,
              c.image_url, ui.quantity, ui.star_level
       FROM user_inventory ui
       INNER JOIN cards c ON ui.card_id = c.id
       WHERE ui.user_id = ? AND ui.card_id = ?
       FOR UPDATE`,
      [userId, cardId]
    );

    if (rows.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        message: 'Bạn không sở hữu nhân vật này.',
      });
    }

    const card = rows[0];
    const upgradeCost = UPGRADE_COSTS[card.rarity];

    if (upgradeCost === undefined) {
      await connection.rollback();

      return res.status(400).json({
        message: 'Độ hiếm này chưa hỗ trợ nâng sao.',
      });
    }

    if (card.star_level >= MAX_STAR_LEVEL) {
      await connection.rollback();

      return res.status(400).json({
        message: 'Nhân vật đã đạt cấp sao tối đa.',
      });
    }

    if (card.quantity < upgradeCost + 1) {
      await connection.rollback();

      return res.status(400).json({
        message: 'Không đủ thẻ để nâng cấp.',
      });
    }

    const oldStarLevel = card.star_level;
    const successRate = UPGRADE_RATES[oldStarLevel];

    if (successRate === undefined) {
      await connection.rollback();

      return res.status(400).json({
        message: 'Cấp sao hiện tại không hợp lệ.',
      });
    }

    const randomValue = Math.random() * 100;
    const success = randomValue < successRate;


    const newStarLevel = success
      ? oldStarLevel + 1
      : oldStarLevel;

    const newQuantity = card.quantity - upgradeCost;

    await connection.execute(
      `UPDATE user_inventory
       SET quantity = ?,
           star_level = ?
       WHERE user_id = ? AND card_id = ?`,
      [
        newQuantity,
        newStarLevel,
        userId,
        cardId,
      ]
    );

    const starMult = 1 + (newStarLevel - 1) * 0.2;

    const finalAtk = Math.round(
      card.base_atk * starMult
    );

    const finalDef = Math.round(
      card.base_def * starMult
    );

    await connection.commit();

    return res.status(200).json({
      success,
      successRate,
      consumed: upgradeCost,
      oldStarLevel,
      newStarLevel,

      message: success
        ? 'Nâng cấp nhân vật thành công!'
        : 'Nâng cấp thất bại! Đã tiêu hao nguyên liệu.',

      card: {
        ...card,
        quantity: newQuantity,
        star_level: newStarLevel,
        final_atk: finalAtk,
        final_def: finalDef,
      },
    });

  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error('Upgrade Card Error:', error);

    return res.status(500).json({
      message: 'Lỗi khi nâng cấp nhân vật.',
    });

  } finally {
    if (connection) {
      connection.release();
    }
  }
}
