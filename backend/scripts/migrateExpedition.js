// File: backend/scripts/migrateExpedition.js
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Nạp biến môi trường từ backend/.env trước khi khởi tạo pool kết nối Aiven
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { default: pool } = await import('../config/db.js');

const runMigration = async () => {
  try {
    const sqlPath = path.resolve(__dirname, '../../database-migration-expedition.sql');
    const sql = await fs.readFile(sqlPath, 'utf8');

    console.log('Đang kết nối Aiven Cloud và tạo bảng boss_expeditions...');
    await pool.query(sql);

    const [rows] = await pool.query("SHOW TABLES LIKE 'boss_expeditions'");
    if (rows.length > 0) {
      console.log('THÀNH CÔNG: Bảng boss_expeditions đã sẵn sàng trên Aiven Cloud.');
    } else {
      console.warn('CẢNH BÁO: Lệnh đã chạy nhưng chưa thấy bảng boss_expeditions.');
    }
  } catch (error) {
    console.error('LỖI MIGRATION:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

runMigration();