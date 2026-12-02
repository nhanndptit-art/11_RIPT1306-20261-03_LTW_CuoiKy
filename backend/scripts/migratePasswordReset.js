import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(scriptDirectory, '../.env') });

const { default: pool } = await import('../config/db.js');

const columns = [
  {
    name: 'auth_version',
    definition: 'INT UNSIGNED NOT NULL DEFAULT 0',
  },
  {
    name: 'must_change_password',
    definition: 'TINYINT(1) NOT NULL DEFAULT 0',
  },
];

const migrate = async () => {
  let connection;
  try {
    connection = await pool.getConnection();
    const [existingColumns] = await connection.execute(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'users'
         AND COLUMN_NAME IN (?, ?)`,
      columns.map((column) => column.name)
    );
    const existingNames = new Set(existingColumns.map((column) => column.COLUMN_NAME));

    for (const column of columns) {
      if (existingNames.has(column.name)) continue;
      await connection.execute(
        `ALTER TABLE users ADD COLUMN ${column.name} ${column.definition}`
      );
      console.log(`[MIGRATE] Added users.${column.name}.`);
    }

    console.log('[MIGRATE] Password reset columns are ready.');
  } finally {
    if (connection) connection.release();
    await pool.end();
  }
};

migrate().catch((error) => {
  console.error('[MIGRATE] Password reset migration failed:', error);
  process.exitCode = 1;
});
