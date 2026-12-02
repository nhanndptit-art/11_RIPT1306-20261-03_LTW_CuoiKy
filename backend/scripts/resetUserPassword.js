import crypto from 'node:crypto';
import dotenv from 'dotenv';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { StringDecoder } from 'node:string_decoder';
import { fileURLToPath } from 'node:url';
import { hashPassword, verifyPassword } from '../utils/password.js';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(scriptDirectory, '../.env') });

process.env.SKIP_DB_STARTUP_CHECK = 'true';
const { default: pool } = await import('../config/db.js');

const ask = async (prompt) => {
  const readline = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await readline.question(prompt)).trim();
  } finally {
    readline.close();
  }
};

const askMasked = (prompt) => new Promise((resolve, reject) => {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    reject(new Error('A TTY is required to read the admin password safely.'));
    return;
  }

  const decoder = new StringDecoder('utf8');
  let value = '';
  let settled = false;
  process.stdout.write(prompt);
  process.stdin.setRawMode(true);
  process.stdin.resume();

  const cleanup = () => {
    if (settled) return;
    settled = true;
    process.stdin.off('data', onData);
    process.stdin.setRawMode(false);
    process.stdin.pause();
    process.stdout.write('\n');
  };

  const onData = (chunk) => {
    const characters = decoder.write(chunk);
    for (const character of characters) {
      if (character === '\u0003') {
        cleanup();
        reject(new Error('Password reset cancelled.'));
        return;
      }
      if (character === '\r' || character === '\n') {
        cleanup();
        resolve(value);
        return;
      }
      if (character === '\u007f' || character === '\b') {
        const charactersBeforeBackspace = Array.from(value);
        if (charactersBeforeBackspace.length > 0) {
          value = charactersBeforeBackspace.slice(0, -1).join('');
          process.stdout.write('\b \b');
        }
      } else if (character >= ' ') {
        value += character;
        process.stdout.write('*');
      }
    }
  };

  process.stdin.on('data', onData);
});

const resetPassword = async () => {
  let connection;
  let transactionStarted = false;
  let target;

  try {
    if (!process.stdin.isTTY || !process.stdout.isTTY) {
      throw new Error('Run this command in an interactive terminal; do not pipe its output.');
    }

    const actorUsername = await ask('Tên đăng nhập admin đang hoạt động: ');
    const targetUsername = await ask('Tên đăng nhập đầy đủ cần đặt lại: ');
    if (!actorUsername || !targetUsername) {
      throw new Error('Cần nhập cả username admin và username tài khoản đích.');
    }

    const adminPassword = await askMasked('Mật khẩu admin (hiện * khi nhập): ');
    if (!adminPassword) {
      throw new Error('Cần nhập mật khẩu admin.');
    }
    const confirmation = await ask(
      `Để xác nhận đặt lại mật khẩu @${targetUsername}, nhập RESET ${targetUsername}: `
    );
    if (confirmation !== `RESET ${targetUsername}`) {
      throw new Error('Nội dung xác nhận không khớp; không có thay đổi nào được thực hiện.');
    }

    const temporaryPassword = crypto.randomBytes(24).toString('base64url');
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const [adminRows] = await connection.execute(
      `SELECT id, password_hash
       FROM users
       WHERE username = ? AND role = 'admin' AND status = 'active'
         AND (locked_until IS NULL OR locked_until <= CURRENT_TIMESTAMP)
       FOR UPDATE`,
      [actorUsername]
    );
    if (adminRows.length === 0 || !verifyPassword(adminPassword, adminRows[0].password_hash)) {
      throw new Error('Admin authentication failed; no changes were made.');
    }

    const [targetRows] = await connection.execute(
      `SELECT id, username, role, status
       FROM users
       WHERE username = ?
       FOR UPDATE`,
      [targetUsername]
    );
    target = targetRows[0];
    if (!target) {
      throw new Error('Target account was not found.');
    }

    await connection.execute(
      `UPDATE users
       SET password_hash = ?,
           password_changed_at = CURRENT_TIMESTAMP,
           failed_login_attempts = 0,
           locked_until = NULL,
           must_change_password = 1,
           auth_version = auth_version + 1
       WHERE id = ?`,
      [hashPassword(temporaryPassword), target.id]
    );

    await connection.execute(
      `INSERT INTO user_audit_logs
         (actor_user_id, target_user_id, action, old_role, new_role, details)
       VALUES (?, ?, 'PASSWORD_RESET', ?, ?, ?)`,
      [
        adminRows[0].id,
        target.id,
        target.role,
        target.role,
        JSON.stringify({ method: 'admin_cli', must_change_password: true }),
      ]
    );

    await connection.commit();
    transactionStarted = false;

    console.log(`Đã đặt lại mật khẩu cho @${target.username} (trạng thái: ${target.status}).`);
    console.log('Mật khẩu tạm (chỉ hiển thị lần này; gửi qua kênh riêng đã xác minh):');
    console.log(temporaryPassword);
    console.log('Tài khoản cần đổi mật khẩu này ngay sau khi đăng nhập.');
  } catch (error) {
    if (transactionStarted && connection) await connection.rollback();
    throw error;
  } finally {
    if (connection) connection.release();
    await pool.end();
  }
};

resetPassword().catch((error) => {
  console.error('[ĐẶT LẠI MẬT KHẨU] Không thể hoàn tất:', error.message);
  process.exitCode = 1;
});
