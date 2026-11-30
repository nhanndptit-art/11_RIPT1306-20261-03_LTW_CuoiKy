// File: backend/scripts/migrateGachaBanners.js
import 'dotenv/config';
import pool from '../config/db.js';

const hasColumn = async (connection, tableName, columnName) => {
  const [rows] = await connection.execute(
    `SELECT COUNT(*) AS cnt
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = ?
       AND COLUMN_NAME = ?`,
    [tableName, columnName]
  );
  return rows[0].cnt > 0;
};

const hasIndex = async (connection, tableName, indexName) => {
  const [rows] = await connection.execute(
    `SELECT COUNT(*) AS cnt
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = ?
       AND INDEX_NAME = ?`,
    [tableName, indexName]
  );
  return rows[0].cnt > 0;
};

const hasConstraint = async (connection, tableName, constraintName) => {
  const [rows] = await connection.execute(
    `SELECT COUNT(*) AS cnt
     FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = ?
       AND CONSTRAINT_NAME = ?`,
    [tableName, constraintName]
  );
  return rows[0].cnt > 0;
};

const upsertBanner = async (connection, banner) => {
  await connection.execute(
    `INSERT INTO gacha_banners (
       code, name, subtitle, description, banner_type, pity_group,
       featured_card_id, image_url, cost_per_roll, discount_percent,
       soft_pity_start, hard_pity_limit, epic_pity_limit, rate_up_chance,
       rate_legendary, rate_epic, rate_rare, rate_common,
       max_rolls_per_user, status, is_active, sort_order, start_at, end_at
     )
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       name = VALUES(name),
       subtitle = VALUES(subtitle),
       description = VALUES(description),
       banner_type = VALUES(banner_type),
       pity_group = VALUES(pity_group),
       featured_card_id = VALUES(featured_card_id),
       image_url = VALUES(image_url),
       cost_per_roll = VALUES(cost_per_roll),
       discount_percent = VALUES(discount_percent),
       soft_pity_start = VALUES(soft_pity_start),
       hard_pity_limit = VALUES(hard_pity_limit),
       epic_pity_limit = VALUES(epic_pity_limit),
       rate_up_chance = VALUES(rate_up_chance),
       rate_legendary = VALUES(rate_legendary),
       rate_epic = VALUES(rate_epic),
       rate_rare = VALUES(rate_rare),
       rate_common = VALUES(rate_common),
       max_rolls_per_user = VALUES(max_rolls_per_user),
       sort_order = VALUES(sort_order)`,
    [
      banner.code,
      banner.name,
      banner.subtitle,
      banner.description,
      banner.banner_type,
      banner.pity_group,
      banner.featured_card_id,
      banner.image_url,
      banner.cost_per_roll,
      banner.discount_percent,
      banner.soft_pity_start,
      banner.hard_pity_limit,
      banner.epic_pity_limit,
      banner.rate_up_chance,
      banner.rate_legendary,
      banner.rate_epic,
      banner.rate_rare,
      banner.rate_common,
      banner.max_rolls_per_user,
      'ACTIVE',
      1,
      banner.sort_order,
      null,
      null,
    ]
  );

  const [rows] = await connection.execute(
    'SELECT id FROM gacha_banners WHERE code = ?',
    [banner.code]
  );
  return rows[0].id;
};

const syncBannerPool = async (connection, bannerId, cards, rateUpCardId = null) => {
  for (const card of cards) {
    const isRateUp = rateUpCardId !== null && card.id === rateUpCardId ? 1 : 0;
    await connection.execute(
      `INSERT INTO gacha_banner_pool (banner_id, card_id, is_rate_up, weight_override)
       VALUES (?, ?, ?, NULL)
       ON DUPLICATE KEY UPDATE is_rate_up = VALUES(is_rate_up)`,
      [bannerId, card.id, isRateUp]
    );
  }
};

const migrate = async () => {
  const connection = await pool.getConnection();

  try {
    console.log('[MIGRATE] Bắt đầu khởi tạo schema Hệ thống Banner Gacha...');

    // 1. Bảng gacha_banners
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS gacha_banners (
        id INT AUTO_INCREMENT PRIMARY KEY,
        code VARCHAR(64) NOT NULL UNIQUE,
        name VARCHAR(120) NOT NULL,
        subtitle VARCHAR(180) NULL,
        description TEXT NULL,
        banner_type ENUM('BEGINNER', 'LIMITED', 'STANDARD', 'ELEMENTAL') NOT NULL DEFAULT 'LIMITED',
        pity_group VARCHAR(50) NOT NULL DEFAULT 'LIMITED',
        featured_card_id INT NULL,
        image_url VARCHAR(255) NULL,
        cost_per_roll INT NOT NULL DEFAULT 160,
        discount_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
        soft_pity_start INT NOT NULL DEFAULT 60,
        hard_pity_limit INT NOT NULL DEFAULT 90,
        epic_pity_limit INT NOT NULL DEFAULT 10,
        rate_up_chance DECIMAL(5,4) NOT NULL DEFAULT 0.5000,
        rate_legendary DECIMAL(5,4) NOT NULL DEFAULT 0.0150,
        rate_epic DECIMAL(5,4) NOT NULL DEFAULT 0.0850,
        rate_rare DECIMAL(5,4) NOT NULL DEFAULT 0.3000,
        rate_common DECIMAL(5,4) NOT NULL DEFAULT 0.6000,
        max_rolls_per_user INT NULL DEFAULT NULL,
        status ENUM('DRAFT', 'ACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        sort_order INT NOT NULL DEFAULT 0,
        start_at TIMESTAMP NULL DEFAULT NULL,
        end_at TIMESTAMP NULL DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT fk_banner_featured_card FOREIGN KEY (featured_card_id)
          REFERENCES cards(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 2. Bảng gacha_banner_pool
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS gacha_banner_pool (
        id INT AUTO_INCREMENT PRIMARY KEY,
        banner_id INT NOT NULL,
        card_id INT NOT NULL,
        is_rate_up TINYINT(1) NOT NULL DEFAULT 0,
        weight_override INT NULL DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_banner_card (banner_id, card_id),
        CONSTRAINT fk_pool_banner FOREIGN KEY (banner_id)
          REFERENCES gacha_banners(id) ON DELETE CASCADE,
        CONSTRAINT fk_pool_card FOREIGN KEY (card_id)
          REFERENCES cards(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 3. Bảng user_pity_state (dùng chung Pity theo pity_group)
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS user_pity_state (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        pity_group VARCHAR(50) NOT NULL,
        pity_count INT NOT NULL DEFAULT 0,
        epic_pity_count INT NOT NULL DEFAULT 0,
        guaranteed_rate_up TINYINT(1) NOT NULL DEFAULT 0,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_user_pity_group (user_id, pity_group),
        CONSTRAINT fk_pity_state_user FOREIGN KEY (user_id)
          REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 4. Bảng user_banner_progress (đếm tổng lượt theo từng banner cho giới hạn 30 lượt Tân thủ)
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS user_banner_progress (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        banner_id INT NOT NULL,
        total_rolls INT NOT NULL DEFAULT 0,
        legendary_hits INT NOT NULL DEFAULT 0,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_user_banner_progress (user_id, banner_id),
        CONSTRAINT fk_banner_progress_user FOREIGN KEY (user_id)
          REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_banner_progress_banner FOREIGN KEY (banner_id)
          REFERENCES gacha_banners(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 5. Thêm cột banner_id vào gacha_logs (an toàn nếu đã tồn tại)
    if (!(await hasColumn(connection, 'gacha_logs', 'banner_id'))) {
      await connection.execute(
        'ALTER TABLE gacha_logs ADD COLUMN banner_id INT NULL AFTER user_id'
      );
      console.log('[MIGRATE] Đã thêm cột banner_id vào bảng gacha_logs.');
    }

    if (!(await hasIndex(connection, 'gacha_logs', 'idx_gacha_logs_user_banner'))) {
      await connection.execute(
        'ALTER TABLE gacha_logs ADD INDEX idx_gacha_logs_user_banner (user_id, banner_id, pulled_at)'
      );
    }

    if (!(await hasConstraint(connection, 'gacha_logs', 'fk_logs_banner'))) {
      await connection.execute(
        `ALTER TABLE gacha_logs
         ADD CONSTRAINT fk_logs_banner FOREIGN KEY (banner_id)
         REFERENCES gacha_banners(id) ON DELETE SET NULL`
      );
    }

    // 6. Đọc danh sách thẻ hiện có trên Aiven và seed các Banner
    await connection.beginTransaction();

    const [activeCards] = await connection.execute(
      `SELECT id, name, title, rarity, element, image_url
       FROM cards
       WHERE is_active = 1
         AND rarity IN ('Legendary', 'Epic', 'Rare', 'Common')
       ORDER BY FIELD(rarity, 'Legendary', 'Epic', 'Rare', 'Common'), id ASC`
    );

    const legendaryCards = activeCards.filter((c) => c.rarity === 'Legendary');
    if (legendaryCards.length === 0) {
      throw new Error('Không tìm thấy thẻ Legendary nào đang hoạt động trong bảng cards.');
    }

    console.log(
      `[MIGRATE] Tìm thấy ${activeCards.length} thẻ hợp lệ, trong đó có ${legendaryCards.length} thẻ Legendary: ${legendaryCards.map((c) => c.name).join(', ')}`
    );

    // 6a. Seed Banner Tân thủ (30 lượt, giảm giá 20% -> 128 Gems/lượt, chắc chắn 1 Legendary)
    const beginnerBannerId = await upsertBanner(connection, {
      code: 'BEGINNER_WELCOME',
      name: 'CỔNG KHỞI NGUYÊN // TÂN THỦ',
      subtitle: 'Giảm 20% chi phí • Tối đa 30 lượt • Chắc chắn 1 Huyền Thoại',
      description:
        'Cổng triệu hồi ưu đãi dành cho tân thủ với chi phí chỉ 128 Gems/lượt. Đảm bảo nhận ít nhất 1 thẻ Huyền Thoại ngẫu nhiên trong tối đa 30 lượt trước khi cổng tự động đóng.',
      banner_type: 'BEGINNER',
      pity_group: 'BEGINNER',
      featured_card_id: legendaryCards[0].id,
      image_url: legendaryCards[0].image_url,
      cost_per_roll: 128,
      discount_percent: 20,
      soft_pity_start: 0,
      hard_pity_limit: 30,
      epic_pity_limit: 10,
      rate_up_chance: 0.0,
      rate_legendary: 0.015,
      rate_epic: 0.085,
      rate_rare: 0.3,
      rate_common: 0.6,
      max_rolls_per_user: 30,
      sort_order: 1,
    });
    await syncBannerPool(connection, beginnerBannerId, activeCards, null);

    // 6b. Seed Banner Nhân vật chủ chốt cho từng thẻ Legendary (dùng chung Pity nhóm LIMITED)
    for (let i = 0; i < legendaryCards.length; i += 1) {
      const hero = legendaryCards[i];
      const bannerId = await upsertBanner(connection, {
        code: `LIMITED_CARD_${hero.id}`,
        name: `TIÊU ĐIỂM // ${hero.name}`,
        subtitle: `${hero.title} • Hệ ${hero.element} • Rate-up 50/50`,
        description: `Cổng triệu hồi tiêu điểm của ${hero.name}. Dùng chung mốc bảo hiểm Soft Pity 60 / Hard Pity 90 và Bảo hiểm 50/50 với các cổng Nhân vật Giới hạn khác.`,
        banner_type: 'LIMITED',
        pity_group: 'LIMITED',
        featured_card_id: hero.id,
        image_url: hero.image_url,
        cost_per_roll: 160,
        discount_percent: 0,
        soft_pity_start: 60,
        hard_pity_limit: 90,
        epic_pity_limit: 10,
        rate_up_chance: 0.5,
        rate_legendary: 0.015,
        rate_epic: 0.085,
        rate_rare: 0.3,
        rate_common: 0.6,
        max_rolls_per_user: null,
        sort_order: 10 + i,
      });

      // Nhân vật chủ chốt is_rate_up = 1; các thẻ Legendary khác trong pool là is_rate_up = 0 (lệch rate)
      await syncBannerPool(connection, bannerId, activeCards, hero.id);
    }

    // 7. Kế thừa pity_count cũ của người chơi sang nhóm LIMITED (không ghi đè nếu đã tồn tại)
    const [migratedPity] = await connection.execute(`
      INSERT IGNORE INTO user_pity_state (user_id, pity_group, pity_count, epic_pity_count, guaranteed_rate_up)
      SELECT id, 'LIMITED', LEAST(GREATEST(pity_count, 0), 89), 0, 0
      FROM users
      WHERE pity_count > 0
    `);

    await connection.commit();

    console.log(`[MIGRATE] Hoàn tất! Đã tạo/đồng bộ ${1 + legendaryCards.length} Banner.`);
    console.log(
      `[MIGRATE] Đã kế thừa pity_count cũ cho ${migratedPity.affectedRows} tài khoản sang nhóm LIMITED.`
    );
  } catch (error) {
    await connection.rollback();
    console.error('[MIGRATE] Lỗi migration Banner Gacha:', error);
    process.exitCode = 1;
  } finally {
    connection.release();
    await pool.end();
  }
};

migrate();