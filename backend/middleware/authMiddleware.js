import jwt from 'jsonwebtoken';
import pool from '../config/db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'btl_ltw_game_secret_key_2026';

// Kiểm tra token và đồng bộ quyền/trạng thái tài khoản từ database.
export const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Bạn cần đăng nhập để thực hiện thao tác này.' });
  }

  const token = authHeader.split(' ')[1];
  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return res.status(403).json({ message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
  }

  try {
    const [rows] = await pool.execute(
      'SELECT id, username, role, status, auth_version, must_change_password FROM users WHERE id = ?',
      [decoded.id]
    );

    if (rows.length === 0 || rows[0].status !== 'active') {
      return res.status(403).json({ message: 'Tài khoản không còn hoạt động.' });
    }
    const tokenAuthVersion = Number(decoded.auth_version ?? 0);
    if (tokenAuthVersion !== Number(rows[0].auth_version)) {
      return res.status(403).json({ message: 'Phiên đăng nhập đã bị thu hồi.' });
    }

    req.user = {
      ...decoded,
      ...rows[0],
      must_change_password: Boolean(rows[0].must_change_password),
    };
    return next();
  } catch (error) {
    console.error('Verify Token Account Error:', error);
    return res.status(500).json({ message: 'Không thể xác minh tài khoản đăng nhập.' });
  }
};

export const requirePasswordChangeComplete = (req, res, next) => {
  if (req.user?.must_change_password) {
    return res.status(403).json({
      code: 'PASSWORD_CHANGE_REQUIRED',
      message: 'Bạn cần đổi mật khẩu tạm trước khi tiếp tục.',
    });
  }
  return next();
};

export const authenticateSocketToken = async (token) => {
  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch {
    throw new Error('INVALID_SOCKET_TOKEN');
  }

  if (!decoded || typeof decoded !== 'object' || !decoded.id) {
    throw new Error('INVALID_SOCKET_TOKEN');
  }

  try {
    const [rows] = await pool.execute(
      'SELECT id, username, status, auth_version, must_change_password FROM users WHERE id = ?',
      [decoded.id]
    );

    if (rows.length === 0 || rows[0].status !== 'active') {
      throw new Error('INACTIVE_SOCKET_ACCOUNT');
    }
    if (
      Number(decoded.auth_version ?? 0) !== Number(rows[0].auth_version)
      || Boolean(rows[0].must_change_password)
    ) {
      throw new Error('INVALID_SOCKET_SESSION');
    }

    return { id: rows[0].id, username: rows[0].username };
  } catch (error) {
    if (!['INACTIVE_SOCKET_ACCOUNT', 'INVALID_SOCKET_SESSION'].includes(error.message)) {
      console.error('Socket Token Account Error:', error);
    }
    throw error;
  }
};

// Kiểm tra quyền hạn (player, vip, admin)
export const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Truy cập bị từ chối. Yêu cầu quyền: ${allowedRoles.join(' hoặc ')}.`,
      });
    }
    next();
  };
};

// Chống xem/sửa trộm dữ liệu của người chơi khác
export const verifySelfOrAdmin = (req, res, next) => {
  const targetUserId = Number(req.params.userId || req.body.userId);
  if (req.user.role === 'admin' || req.user.id === targetUserId) {
    return next();
  }
  return res.status(403).json({
    message: 'Bạn không có quyền truy cập dữ liệu của người chơi khác.',
  });
};
