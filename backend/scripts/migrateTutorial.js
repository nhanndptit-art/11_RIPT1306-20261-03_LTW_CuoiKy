// File: backend/scripts/migrateTutorial.js
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { default: pool } = await import('../config/db.js');

const runMigration = async () => {
  try {
    const sqlPath = path.resolve(__dirname, '../../database/database-migration-tutorial.sql');
    const createTableSql = await fs.readFile(sqlPath, 'utf8');

    console.log('Đang kết nối MySQL và tạo bảng user_tutorials...');
    await pool.query(createTableSql);

    const [seedResult] = await pool.execute(
      `INSERT IGNORE INTO user_tutorials (user_id, status, current_step, completed_at)
       SELECT id, 'COMPLETED', 0, CURRENT_TIMESTAMP
       FROM users`
    );

    const [rows] = await pool.query("SHOW TABLES LIKE 'user_tutorials'");
    if (rows.length > 0) {
      console.log(
        `THÀNH CÔNG: Bảng user_tutorials đã sẵn sàng. Đã đánh dấu COMPLETED cho ${seedResult.affectedRows} tài khoản cũ.`
      );
    } else {
      console.warn('CẢNH BÁO: Lệnh đã chạy nhưng chưa thấy bảng user_tutorials.');
    }
  } catch (error) {
    console.error('LỖI MIGRATION TUTORIAL:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

runMigration();