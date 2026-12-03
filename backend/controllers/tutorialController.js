// File: backend/controllers/tutorialController.js
import pool from '../config/db.js';

const VALID_STATUSES = new Set(['IN_PROGRESS', 'COMPLETED', 'SKIPPED']);
const MAX_TUTORIAL_STEP = 14;

export const getTutorialState = async (req, res) => {
  try {
    const userId = Number(req.params.userId);
    if (!Number.isInteger(userId) || userId < 1) {
      return res.status(400).json({ message: 'Định danh người dùng không hợp lệ.' });
    }

    const [rows] = await pool.execute(
      `SELECT status, current_step, completed_at
       FROM user_tutorials
       WHERE user_id = ?
       LIMIT 1`,
      [userId]
    );

    if (rows.length === 0) {
      return res.status(200).json({
        tutorial: {
          status: 'COMPLETED',
          current_step: 0,
          completed_at: null,
        },
      });
    }

    return res.status(200).json({
      tutorial: {
        status: rows[0].status,
        current_step: Number(rows[0].current_step) || 0,
        completed_at: rows[0].completed_at,
      },
    });
  } catch (error) {
    console.error('Get Tutorial State Error:', error);
    return res.status(500).json({ message: 'Không thể tải trạng thái hướng dẫn.' });
  }
};

export const updateTutorialState = async (req, res) => {
  try {
    const userId = Number(req.params.userId);
    if (!Number.isInteger(userId) || userId < 1) {
      return res.status(400).json({ message: 'Định danh người dùng không hợp lệ.' });
    }

    const { status, current_step: rawStep } = req.body || {};

    if (status !== undefined && !VALID_STATUSES.has(status)) {
      return res.status(400).json({ message: 'Trạng thái hướng dẫn không hợp lệ.' });
    }

    let parsedStep;
    if (rawStep !== undefined) {
      parsedStep = Number(rawStep);
      if (!Number.isInteger(parsedStep) || parsedStep < 0 || parsedStep > MAX_TUTORIAL_STEP) {
        return res.status(400).json({ message: 'Bước hướng dẫn không hợp lệ.' });
      }
    }

    if (status === undefined && parsedStep === undefined) {
      return res.status(400).json({ message: 'Thiếu dữ liệu cập nhật hướng dẫn.' });
    }

    const [rows] = await pool.execute(
      `SELECT status, current_step, completed_at
       FROM user_tutorials
       WHERE user_id = ?
       LIMIT 1`,
      [userId]
    );

    if (rows.length === 0) {
      return res.status(200).json({
        tutorial: {
          status: 'COMPLETED',
          current_step: 0,
          completed_at: null,
        },
      });
    }

    const existing = rows[0];
    // Đã hoàn thành hoặc đã bỏ qua thì giữ nguyên (tránh ghi đè khi xem lại ở chế độ Replay)
    if (existing.status !== 'IN_PROGRESS') {
      return res.status(200).json({
        tutorial: {
          status: existing.status,
          current_step: Number(existing.current_step) || 0,
          completed_at: existing.completed_at,
        },
      });
    }

    const nextStatus = status ?? existing.status;
    const nextStep = parsedStep ?? Number(existing.current_step) ?? 0;
    const isFinished = nextStatus === 'COMPLETED' || nextStatus === 'SKIPPED';

    await pool.execute(
      `UPDATE user_tutorials
       SET status = ?,
           current_step = ?,
           completed_at = CASE WHEN ? THEN CURRENT_TIMESTAMP ELSE completed_at END
       WHERE user_id = ?`,
      [nextStatus, nextStep, isFinished ? 1 : 0, userId]
    );

    const [updatedRows] = await pool.execute(
      `SELECT status, current_step, completed_at
       FROM user_tutorials
       WHERE user_id = ?
       LIMIT 1`,
      [userId]
    );

    return res.status(200).json({
      tutorial: {
        status: updatedRows[0].status,
        current_step: Number(updatedRows[0].current_step) || 0,
        completed_at: updatedRows[0].completed_at,
      },
    });
  } catch (error) {
    console.error('Update Tutorial State Error:', error);
    return res.status(500).json({ message: 'Không thể cập nhật trạng thái hướng dẫn.' });
  }
};