import pool from '../config/db.js';

const card = {
  name: 'Akira Zero',
  title: 'The Zero Protocol',
  rarity: 'Legendary',
  element: 'Void',
  weight: 100,
  baseAtk: 100,
  baseDef: 100,
  imageUrl: 'akira_zero.webp',
};

const bosses = Array.from({ length: 10 }, (_, index) => {
  const floor = index + 1;
  return {
    floor,
    name: `Boss ${String(floor).padStart(2, '0')}`,
    title: floor === 1 ? 'Thử thách khởi đầu' : `Thử thách tầng ${floor}`,
    element: ['Fire', 'Water', 'Wind', 'Earth', 'Light', 'Dark'][(floor - 1) % 6],
    requiredAttack: 100 + (floor - 1) * 50,
    requiredDefense: 80 + (floor - 1) * 40,
    firstClearGems: 100,
    repeatGems: 20,
    staminaCost: 10,
    imageUrl: `boss_${floor}.jpg`,
  };
});

const seed = async () => {
  let connection;
  let transactionStarted = false;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    await connection.execute(
      `INSERT INTO cards
         (name, title, rarity, element, weight, base_atk, base_def, image_url, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
      [
        card.name,
        card.title,
        card.rarity,
        card.element,
        card.weight,
        card.baseAtk,
        card.baseDef,
        card.imageUrl,
      ]
    );

    const [cardRows] = await connection.execute(
      'SELECT id, image_url FROM cards WHERE name = ?',
      [card.name]
    );
    if (cardRows.length !== 1) {
      throw new Error(`Không tìm thấy thẻ seed "${card.name}" sau khi ghi dữ liệu.`);
    }

    for (const boss of bosses) {
      await connection.execute(
        `INSERT INTO bosses
           (floor_number, stage_type, name, title, element, req_atk, req_def,
            mech_type, first_clear_gems, repeat_gems, stamina_cost, image_url)
         VALUES (?, 'BOSS', ?, ?, ?, ?, ?, 'NONE', ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE floor_number = VALUES(floor_number)`,
        [
          boss.floor,
          boss.name,
          boss.title,
          boss.element,
          boss.requiredAttack,
          boss.requiredDefense,
          boss.firstClearGems,
          boss.repeatGems,
          boss.staminaCost,
          boss.imageUrl,
        ]
      );
    }

    await connection.execute(
      `INSERT INTO gacha_banners
         (code, name, subtitle, description, banner_type, pity_group,
          featured_card_id, image_url, cost_per_roll, status, is_active, sort_order)
       VALUES
         ('SEED_STARTER', 'Cổng khởi nguyên', 'Banner dữ liệu mẫu',
          'Banner cơ bản được tạo bởi script seed.', 'STANDARD', 'STANDARD',
          ?, ?, 160, 'ACTIVE', 1, 1)
       ON DUPLICATE KEY UPDATE code = VALUES(code)`,
      [cardRows[0].id, cardRows[0].image_url]
    );

    const [bannerRows] = await connection.execute(
      'SELECT id FROM gacha_banners WHERE code = ?',
      ['SEED_STARTER']
    );
    if (bannerRows.length !== 1) {
      throw new Error('Không tìm thấy banner seed sau khi ghi dữ liệu.');
    }

    await connection.execute(
      `INSERT IGNORE INTO gacha_banner_pool (banner_id, card_id, is_rate_up)
       VALUES (?, ?, 1)`,
      [bannerRows[0].id, cardRows[0].id]
    );

    await connection.commit();
    transactionStarted = false;
    console.log(
      `[SEED] Hoàn tất: ${bosses.length} boss, 1 thẻ và 1 banner; không tạo tài khoản.`
    );
  } catch (error) {
    if (connection && transactionStarted) {
      await connection.rollback();
    }
    console.error('[SEED] Không thể tạo dữ liệu catalog:', error.message);
    process.exitCode = 1;
  } finally {
    if (connection) {
      connection.release();
    }
    await pool.end();
  }
};

await seed();
