import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import { recoverStamina } from '../utils/stamina.js';
import { hashPassword, isValidNewPassword, verifyPassword } from '../utils/password.js';

const JWT_SECRET = process.env.JWT_SECRET || 'btl_ltw_game_secret_key_2026';

const generateToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      role: user.role,
      auth_version: Number(user.auth_version) || 0,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

export const registerUser = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    const cleanUsername = typeof username === 'string' ? username.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!cleanUsername || typeof password !== 'string' || !password || cleanUsername.length < 3) {
      return res.status(400).json({
        message: 'Tên đăng nhập phải từ 3 ký tự trở lên và không được để trống mật khẩu.',
      });
    }

    if (email != null && typeof email !== 'string') {
      return res.status(400).json({ message: 'Địa chỉ email không hợp lệ.' });
    }

    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ message: 'Địa chỉ email không hợp lệ.' });
    }

    const [existingUsers] = await pool.execute(
      'SELECT id FROM users WHERE username = ?',
      [cleanUsername]
    );

    if (existingUsers.length > 0) {
      return res.status(409).json({
        message: 'Tên đăng nhập đã tồn tại.',
      });
    }

    if (cleanEmail) {
      const [existingEmails] = await pool.execute(
        'SELECT id FROM users WHERE email = ?',
        [cleanEmail]
      );

      if (existingEmails.length > 0) {
        return res.status(409).json({ message: 'Địa chỉ email đã được sử dụng.' });
      }
    }

    const passwordHash = hashPassword(password);
    const initialGems = 4800;
    const defaultRole = 'user';

    const [result] = await pool.execute(
      'INSERT INTO users (username, email, password_hash, gems, pity_count, role) VALUES (?, ?, ?, ?, 0, ?)',
      [cleanUsername, cleanEmail || null, passwordHash, initialGems, defaultRole]
    );

    await pool.execute(
      `INSERT IGNORE INTO user_tutorials (user_id, status, current_step)
       VALUES (?, 'IN_PROGRESS', 0)`,
      [result.insertId]
    );

    const newUser = {
      id: result.insertId,
      username: cleanUsername,
      email: cleanEmail || null,
      gems: initialGems,
      pity_count: 0,
      highest_boss_floor: 0,
      stamina: 100,
      stamina_updated_at_ms: Date.now(),
      role: defaultRole,
      auth_version: 0,
      must_change_password: false,
    };

    const token = generateToken(newUser);

    return res.status(201).json({ user: newUser, token });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'Tên đăng nhập hoặc email đã được sử dụng.',
      });
    }

    console.error('Register Error:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi đăng ký tài khoản.' });
  }
};

export const loginUser = async (req, res) => {
  const { username, password } = req.body;
  const cleanUsername = typeof username === 'string' ? username.trim() : '';

  if (!cleanUsername || typeof password !== 'string' || !password) {
    return res.status(400).json({
      message: 'Vui lòng nhập đầy đủ định danh và mật khẩu.',
    });
  }

  let connection;
  let transactionStarted = false;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const [rows] = await connection.execute(
      `SELECT id, username, email, password_hash, gems, pity_count,
              highest_boss_floor, stamina, role, status, failed_login_attempts,
              auth_version, must_change_password,
              UNIX_TIMESTAMP(stamina_updated_at) AS stamina_updated_at_seconds,
              UNIX_TIMESTAMP(CURRENT_TIMESTAMP) AS database_now_seconds,
              locked_until,
              (locked_until IS NOT NULL AND locked_until > CURRENT_TIMESTAMP) AS is_locked,
              GREATEST(0, TIMESTAMPDIFF(SECOND, CURRENT_TIMESTAMP, locked_until)) AS lock_remaining_seconds
       FROM users
       WHERE username = ?
       FOR UPDATE`,
      [cleanUsername]
    );

    if (rows.length === 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(401).json({ message: 'Sai tên đăng nhập hoặc mật khẩu truy cập.' });
    }

    const account = rows[0];
    if (account.status !== 'active') {
      await connection.rollback();
      transactionStarted = false;
      return res.status(403).json({ message: 'Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.' });
    }

    if (Boolean(account.is_locked)) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(423).json({
        message: 'Tài khoản đang bị khóa đăng nhập tạm thời.',
        lock_remaining_seconds: Number(account.lock_remaining_seconds),
      });
    }

    if (!verifyPassword(password, account.password_hash)) {
      const failedAttempts = Number(account.failed_login_attempts) + 1;
      await connection.execute(
        `UPDATE users
         SET failed_login_attempts = ?,
             locked_until = CASE
               WHEN ? >= 15 THEN DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 1 DAY)
               WHEN ? >= 10 THEN DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 30 MINUTE)
               WHEN ? >= 5 THEN DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 5 MINUTE)
               ELSE NULL
             END
         WHERE id = ?`,
        [failedAttempts, failedAttempts, failedAttempts, failedAttempts, account.id]
      );

      if (failedAttempts >= 5) {
        const [lockRows] = await connection.execute(
          `SELECT GREATEST(0, TIMESTAMPDIFF(SECOND, CURRENT_TIMESTAMP, locked_until)) AS lock_remaining_seconds
           FROM users
           WHERE id = ?`,
          [account.id]
        );
        await connection.commit();
        transactionStarted = false;
        return res.status(423).json({
          message: 'Tài khoản đã bị khóa đăng nhập tạm thời do nhập sai mật khẩu nhiều lần.',
          lock_remaining_seconds: Number(lockRows[0].lock_remaining_seconds),
        });
      }

      await connection.commit();
      transactionStarted = false;
      return res.status(401).json({ message: 'Sai tên đăng nhập hoặc mật khẩu truy cập.' });
    }

    const staminaState = await recoverStamina(connection, account);
    await connection.execute(
      `UPDATE users
       SET failed_login_attempts = 0, locked_until = NULL, last_login_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [account.id]
    );
    await connection.commit();
    transactionStarted = false;

    const user = {
      id: account.id,
      username: account.username,
      email: account.email,
      gems: account.gems,
      pity_count: account.pity_count,
      highest_boss_floor: account.highest_boss_floor,
      ...staminaState,
      role: account.role,
      auth_version: Number(account.auth_version) || 0,
      must_change_password: Boolean(account.must_change_password),
    };
    const token = generateToken(user);

    return res.status(200).json({ user, token });
  } catch (error) {
    if (connection && transactionStarted) await connection.rollback();
    console.error('Login Error:', error);
    return res.status(500).json({ message: 'Lỗi kết nối cơ sở dữ liệu khi đăng nhập.' });
  } finally {
    if (connection) connection.release();
  }
};

export const changePassword = async (req, res) => {
  const { newPassword } = req.body || {};
  if (!isValidNewPassword(newPassword)) {
    return res.status(400).json({
      message: 'Mật khẩu mới phải có độ dài từ 12 đến 128 ký tự.',
    });
  }

  let connection;
  let transactionStarted = false;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const [rows] = await connection.execute(
      `SELECT id, username, email, password_hash, gems, pity_count,
              highest_boss_floor, stamina, role, auth_version,
              must_change_password,
              UNIX_TIMESTAMP(stamina_updated_at) * 1000 AS stamina_updated_at_ms
       FROM users
       WHERE id = ? AND status = 'active'
       FOR UPDATE`,
      [req.user.id]
    );
    const account = rows[0];
    if (!account) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(403).json({ message: 'Tài khoản không còn hoạt động.' });
    }
    if (
      Number(account.auth_version) !== Number(req.user.auth_version)
      || !Boolean(account.must_change_password)
    ) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(409).json({ message: 'Yêu cầu đổi mật khẩu không còn hợp lệ.' });
    }
    if (verifyPassword(newPassword, account.password_hash)) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(400).json({ message: 'Mật khẩu mới phải khác mật khẩu tạm.' });
    }

    const nextAuthVersion = Number(account.auth_version) + 1;
    await connection.execute(
      `UPDATE users
       SET password_hash = ?,
           password_changed_at = CURRENT_TIMESTAMP,
           must_change_password = 0,
           auth_version = ?,
           failed_login_attempts = 0,
           locked_until = NULL
       WHERE id = ?`,
      [hashPassword(newPassword), nextAuthVersion, account.id]
    );
    await connection.execute(
      `INSERT INTO user_audit_logs
         (actor_user_id, target_user_id, action, old_role, new_role, details)
       VALUES (?, ?, 'PASSWORD_CHANGED', ?, ?, ?)`,
      [
        account.id,
        account.id,
        account.role,
        account.role,
        JSON.stringify({ method: 'forced_password_change' }),
      ]
    );
    await connection.commit();
    transactionStarted = false;

    const user = {
      id: account.id,
      username: account.username,
      email: account.email,
      gems: account.gems,
      pity_count: account.pity_count,
      highest_boss_floor: account.highest_boss_floor,
      stamina: account.stamina,
      stamina_updated_at_ms: Number(account.stamina_updated_at_ms),
      role: account.role,
      auth_version: nextAuthVersion,
      must_change_password: false,
    };

    return res.status(200).json({ user, token: generateToken(user) });
  } catch (error) {
    if (connection && transactionStarted) await connection.rollback();
    console.error('Change Password Error:', error);
    return res.status(500).json({ message: 'Không thể cập nhật mật khẩu.' });
  } finally {
    if (connection) connection.release();
  }
};

export const getLoginLockStatus = async (req, res) => {
  const username = typeof req.query.username === 'string' ? req.query.username.trim() : '';
  if (!username) {
    return res.status(400).json({ message: 'Vui lòng nhập định danh.' });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT GREATEST(0, TIMESTAMPDIFF(SECOND, CURRENT_TIMESTAMP, locked_until)) AS lock_remaining_seconds
       FROM users
       WHERE username = ? AND status = 'active'`,
      [username]
    );
    return res.status(200).json({
      lock_remaining_seconds: Number(rows[0]?.lock_remaining_seconds || 0),
    });
  } catch (error) {
    console.error('Get Login Lock Status Error:', error);
    return res.status(500).json({ message: 'Không thể kiểm tra trạng thái khóa đăng nhập.' });
  }
};