import pool from '../config/db.js';
import { recoverStamina } from '../utils/stamina.js';

// Quy tắc khắc chế 7 nguyên tố:
// Vòng 5 hệ: THERMAL -> KINETIC -> VOLT -> CYBER -> SONIC -> THERMAL
// Cặp đối nghịch: PLASMA <-> AETHER
const ELEMENT_ADVANTAGE = {
  THERMAL: 'KINETIC',
  KINETIC: 'VOLT',
  VOLT: 'CYBER',
  CYBER: 'SONIC',
  SONIC: 'THERMAL',
  PLASMA: 'AETHER',
  AETHER: 'PLASMA',
};

// Cấu hình thời gian Viễn chinh: 60 giây (1 phút) mỗi lượt lặp
const EXPEDITION_SECONDS_PER_RUN = 60;
const MAX_EXPEDITION_RUNS = 100;
const STAMINA_CAP = 100;

const getElementMultiplier = (attackerElement, defenderElement) => {
  if (attackerElement === 'NAN' || defenderElement === 'NAN') return 1.0;
  if (ELEMENT_ADVANTAGE[attackerElement] === defenderElement) return 1.5; // Khắc hệ
  if (ELEMENT_ADVANTAGE[defenderElement] === attackerElement) return 0.75; // Bị khắc
  return 1.0; // Trung tính
};

const matchesElement = (cardElement, requiredElement) =>
  Boolean(requiredElement) && (cardElement === 'NAN' || cardElement === requiredElement);

const formatExpeditionRow = (row) => {
  if (!row) return null;
  const runsCount = Number(row.runs_count);
  const gemsPerRun = Number(row.gems_per_run);
  const secondsPerRun = Number(row.seconds_per_run);
  const startedAtMs = Number(row.started_at_seconds) * 1000;
  const endsAtMs = Number(row.ends_at_seconds) * 1000;

  return {
    id: row.id,
    userId: Number(row.user_id),
    floorNumber: Number(row.floor_number),
    bossName: row.boss_name,
    bossElement: row.boss_element,
    runsCount,
    staminaPerRun: Number(row.stamina_per_run),
    staminaSpent: Number(row.stamina_spent),
    gemsPerRun,
    estimatedGems: runsCount * gemsPerRun,
    secondsPerRun,
    startedAt: startedAtMs,
    endsAt: endsAtMs,
    durationMs: Math.max(0, endsAtMs - startedAtMs),
  };
};

// ============================================================================
// API 1: LẤY DANH SÁCH 10 TẦNG BOSS, TRẠNG THÁI MỞ KHÓA & PHIÊN VIỄN CHINH
// ============================================================================
export const getBossFloors = async (req, res) => {
  let connection;
  let transactionStarted = false;

  try {
    const userId = Number(req.params.userId);
    if (!userId) {
      return res.status(400).json({ message: 'Định danh người dùng không hợp lệ.' });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const [userRows] = await connection.execute(
      `SELECT id, highest_boss_floor, stamina,
              UNIX_TIMESTAMP(stamina_updated_at) AS stamina_updated_at_seconds,
              UNIX_TIMESTAMP(CURRENT_TIMESTAMP) AS database_now_seconds
       FROM users WHERE id = ? FOR UPDATE`,
      [userId]
    );

    if (userRows.length === 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(404).json({ message: 'Không tìm thấy tài khoản.' });
    }

    const user = userRows[0];
    const staminaState = await recoverStamina(connection, user);

    const [expeditionRows] = await connection.execute(
      `SELECT e.id, e.user_id, e.floor_number, e.runs_count,
              e.stamina_per_run, e.stamina_spent, e.gems_per_run, e.seconds_per_run,
              UNIX_TIMESTAMP(e.started_at) AS started_at_seconds,
              UNIX_TIMESTAMP(e.ends_at) AS ends_at_seconds,
              b.name AS boss_name, b.element AS boss_element
       FROM boss_expeditions e
       INNER JOIN bosses b ON b.floor_number = e.floor_number
       WHERE e.user_id = ? AND e.status = 'ACTIVE'
       ORDER BY e.id DESC
       LIMIT 1`,
      [userId]
    );

    await connection.commit();
    transactionStarted = false;

    const [bosses] = await pool.execute('SELECT * FROM bosses ORDER BY floor_number ASC');

    const formattedBosses = bosses.map((boss) => {
      let status = 'LOCKED';
      let rewardGems = boss.first_clear_gems;

      if (boss.floor_number <= user.highest_boss_floor) {
        status = 'CLEARED';
        rewardGems = boss.repeat_gems;
      } else if (boss.floor_number === user.highest_boss_floor + 1) {
        status = 'AVAILABLE';
        rewardGems = boss.first_clear_gems;
      }

      return {
        ...boss,
        status,
        next_reward_gems: rewardGems,
      };
    });

    return res.status(200).json({
      highest_boss_floor: user.highest_boss_floor,
      ...staminaState,
      server_now_ms: Number(user.database_now_seconds) * 1000,
      expedition_seconds_per_run: EXPEDITION_SECONDS_PER_RUN,
      activeExpedition: formatExpeditionRow(expeditionRows[0]),
      bosses: formattedBosses,
    });
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    console.error('Lỗi Get Boss Floors:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi tải Tháp Boss.' });
  } finally {
    if (connection) connection.release();
  }
};

// ============================================================================
// API 2: XỬ LÝ KHIÊU CHIẾN BOSS VÀ TÍNH TOÁN SÁT THƯƠNG
// ============================================================================
export const battleBoss = async (req, res) => {
  const floorNumber = Number(req.params.floorNumber);
  const { userId, cardIds } = req.body;

  if (!userId || !floorNumber) {
    return res.status(400).json({ message: 'Thiếu thông tin người dùng hoặc tầng Boss.' });
  }

  // Validate đội hình: 1-4 thẻ, KHÔNG trùng lặp
  if (!Array.isArray(cardIds) || cardIds.length < 1 || cardIds.length > 4) {
    return res.status(400).json({ message: 'Đội hình xuất trận phải từ 1 đến 4 thẻ bài.' });
  }

  const numericCardIds = cardIds.map(Number);
  if (new Set(numericCardIds).size !== numericCardIds.length) {
    return res.status(400).json({ message: 'Mỗi thẻ bài chỉ được xuất hiện 1 lần trong đội hình.' });
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Khóa dòng user (FOR UPDATE) để an toàn giao dịch cộng Gem
    const [userRows] = await connection.execute(
      `SELECT id, gems, highest_boss_floor, stamina,
              UNIX_TIMESTAMP(stamina_updated_at) AS stamina_updated_at_seconds,
              UNIX_TIMESTAMP(CURRENT_TIMESTAMP) AS database_now_seconds
       FROM users WHERE id = ? FOR UPDATE`,
      [userId]
    );
    if (userRows.length === 0) throw new Error('USER_NOT_FOUND');
    const user = userRows[0];
    const staminaState = await recoverStamina(connection, user);

    // 2. Lấy thông tin Boss & Kiểm tra mở khóa tuần tự
    const [bossRows] = await connection.execute(
      'SELECT * FROM bosses WHERE floor_number = ?',
      [floorNumber]
    );

    if (bossRows.length === 0) throw new Error('BOSS_NOT_FOUND');
    const boss = bossRows[0];

    if (boss.floor_number > user.highest_boss_floor + 1) {
      throw new Error('FLOOR_LOCKED');
    }

    // 3. Lấy chỉ số gốc của các thẻ đang sở hữu từ DB (chống gian lận sửa tham số)
    const placeholders = numericCardIds.map(() => '?').join(', ');
    const [ownedCards] = await connection.execute(
      `SELECT c.id, c.name, c.element, c.base_atk, c.base_def, ui.star_level
       FROM user_inventory ui
       INNER JOIN cards c ON ui.card_id = c.id
       WHERE ui.user_id = ? AND ui.card_id IN (${placeholders})`,
      [userId, ...numericCardIds]
    );

    if (ownedCards.length !== numericCardIds.length) {
      throw new Error('CARD_NOT_OWNED');
    }

    const staminaCost = Number(boss.stamina_cost);
    if (!Number.isInteger(staminaCost) || staminaCost < 0) {
      throw new Error('INVALID_STAMINA_COST');
    }
    if (staminaState.stamina < staminaCost) {
      await connection.commit();
      return res.status(400).json({
        message: `Không đủ STA để khiêu chiến. Cần ${staminaCost} STA.`,
      });
    }
    if (staminaCost > 0) {
      await connection.execute(
        'UPDATE users SET stamina = stamina - ? WHERE id = ?',
        [staminaCost, userId]
      );
    }
    const updatedStamina = staminaState.stamina - staminaCost;

    // 4. BƯỚC TÍNH TOÁN (A): Tổng hợp chỉ số và hệ số nguyên tố
    const battleLogs = [`[INIT] KHỞI TẠO TẦNG ${String(boss.floor_number).padStart(2, '0')}: ${boss.name} [${boss.element}]`];
    let rawTeamAtk = 0;
    let totalTeamDef = 0;

    const unitBreakdowns = ownedCards.map((card) => {
      const starLevel = card.star_level || 1;
      const starMult = 1 + (starLevel - 1) * 0.2; // +20% mỗi cấp sao
      const elemMult = getElementMultiplier(card.element, boss.element);

      const finalAtk = Math.round(card.base_atk * starMult * elemMult);
      const finalDef = Math.round(card.base_def * starMult);

      rawTeamAtk += finalAtk;
      totalTeamDef += finalDef;

      let tag = 'TRUNG TÍNH (1.0x)';
      if (elemMult > 1) tag = 'KHẮC CHẾ (1.5x)';
      if (elemMult < 1) tag = 'BỊ KHẮC (0.75x)';

      battleLogs.push(`[UNIT] ${card.name} (${card.element}|★${starLevel}) -> ATK: ${finalAtk} [${tag}] | DEF: ${finalDef}`);

      return { id: card.id, name: card.name, element: card.element, finalAtk, finalDef };
    });

    // 5. BƯỚC TÍNH TOÁN (B): Cơ chế phá Mech
    let mechBroken = true;
    let effectiveTeamAtk = rawTeamAtk;
    let effectiveReqDef = boss.req_def;

    if (boss.mech_type === 'ELEMENT_SHIELD') {
      const counters = ownedCards.filter((c) => matchesElement(c.element, boss.mech_element)).length;
      if (counters >= 1) {
        effectiveTeamAtk = Math.round(rawTeamAtk * 1.15);
        battleLogs.push(`[MECH // BROKEN] Phá khiên bằng hệ ${boss.mech_element}! Tổng ATK tăng +15% -> ${effectiveTeamAtk}.`);
      } else {
        mechBroken = false;
        effectiveTeamAtk = Math.round(rawTeamAtk * 0.6);
        battleLogs.push(`[MECH // FAILED] Thiếu hệ ${boss.mech_element} phá khiên. ATK giảm 40% -> ${effectiveTeamAtk}.`);
      }
    } else if (boss.mech_type === 'DUAL_CORE_SHIELD') {
      const counters = ownedCards.filter((c) => matchesElement(c.element, boss.mech_element)).length;
      if (counters >= 2) {
        effectiveTeamAtk = Math.round(rawTeamAtk * 1.2);
        battleLogs.push(`[MECH // OVERDRIVE] Phá lõi kép bằng ${counters} thẻ hệ ${boss.mech_element}! ATK tăng +20% -> ${effectiveTeamAtk}.`);
      } else {
        mechBroken = false;
        effectiveTeamAtk = Math.round(rawTeamAtk * 0.5);
        effectiveReqDef = Math.round(boss.req_def * 1.2);
        battleLogs.push(`[MECH // CRITICAL] Cần 2 thẻ hệ ${boss.mech_element}. ATK giảm 50% (${effectiveTeamAtk}), DEF yêu cầu tăng (${effectiveReqDef}).`);
      }
    }

    // 6. BƯỚC TÍNH TOÁN (C): Phán quyết Thắng/Thua
    const isDefPassed = totalTeamDef >= effectiveReqDef;
    const isAtkPassed = effectiveTeamAtk >= boss.req_atk;
    const isVictory = isDefPassed && isAtkPassed;

    battleLogs.push(`[CHECK // DEF] Giáp đội hình: ${totalTeamDef} / Yêu cầu: ${effectiveReqDef} -> ${isDefPassed ? 'ĐẠT' : 'KHÔNG ĐỦ GIÁP'}`);
    battleLogs.push(`[CHECK // ATK] Hỏa lực đội hình: ${effectiveTeamAtk} / Yêu cầu: ${boss.req_atk} -> ${isAtkPassed ? 'ĐẠT' : 'THIẾU SÁT THƯƠNG'}`);

    let gemsEarned = 0;
    let isFirstClear = false;
    let updatedGems = user.gems;
    let updatedHighestFloor = user.highest_boss_floor;

    if (isVictory) {
      isFirstClear = boss.floor_number > user.highest_boss_floor;
      gemsEarned = isFirstClear ? boss.first_clear_gems : boss.repeat_gems;
      updatedGems = user.gems + gemsEarned;
      updatedHighestFloor = Math.max(user.highest_boss_floor, boss.floor_number);

      // Lưu giao dịch cộng Gem
      await connection.execute(
        'UPDATE users SET gems = ?, highest_boss_floor = ? WHERE id = ?',
        [updatedGems, updatedHighestFloor, userId]
      );
      battleLogs.push(`[RESULT // VICTORY] Tiêu diệt thành công! Nhận +${gemsEarned} GEMS.`);
    } else {
      battleLogs.push(`[RESULT // DEFEAT] Đội hình rút lui. Không nhận Gem thưởng.`);
    }

    await connection.commit();

    return res.status(200).json({
      victory: isVictory,
      isFirstClear,
      gemsEarned,
      summary: {
        rawTeamAtk, effectiveTeamAtk, reqAtk: boss.req_atk,
        totalTeamDef, effectiveReqDef,
        mechBroken, isAtkPassed, isDefPassed
      },
      battleLogs,
      unitBreakdowns,
      userState: {
        gems: updatedGems,
        highest_boss_floor: updatedHighestFloor,
        stamina: updatedStamina,
        stamina_updated_at_ms: staminaState.stamina_updated_at_ms,
      }
    });

  } catch (error) {
    await connection.rollback();

    const errMap = {
      USER_NOT_FOUND: [404, 'Không tìm thấy tài khoản.'],
      BOSS_NOT_FOUND: [404, 'Tầng Boss không tồn tại.'],
      FLOOR_LOCKED: [403, 'Tầng bị khóa. Vui lòng vượt tầng trước đó.'],
      CARD_NOT_OWNED: [400, 'Đội hình chứa thẻ bài bạn chưa sở hữu.']
    };

    if (errMap[error.message]) {
      const [status, msg] = errMap[error.message];
      return res.status(status).json({ message: msg });
    }

    console.error('Lỗi Battle Boss:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi mô phỏng trận đánh.' });
  } finally {
    connection.release();
  }
};

// ============================================================================
// API 3: BẮT ĐẦU TREO ẢI VIỄN CHINH (KHÔNG CẦN CHỌN TƯỚNG, TRỪ STA NGAY)
// ============================================================================
export const startBossExpedition = async (req, res) => {
  const floorNumber = Number(req.params.floorNumber);
  const userId = Number(req.body.userId);
  const runsCount = Number(req.body.runsCount);

  if (!userId || !floorNumber) {
    return res.status(400).json({ message: 'Thiếu thông tin người dùng hoặc tầng Boss.' });
  }

  if (!Number.isInteger(runsCount) || runsCount < 1 || runsCount > MAX_EXPEDITION_RUNS) {
    return res.status(400).json({
      message: `Số lượt viễn chinh phải là số nguyên từ 1 đến ${MAX_EXPEDITION_RUNS}.`,
    });
  }

  let connection;
  let transactionStarted = false;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const [userRows] = await connection.execute(
      `SELECT id, gems, highest_boss_floor, stamina,
              UNIX_TIMESTAMP(stamina_updated_at) AS stamina_updated_at_seconds,
              UNIX_TIMESTAMP(CURRENT_TIMESTAMP) AS database_now_seconds
       FROM users WHERE id = ? FOR UPDATE`,
      [userId]
    );

    if (userRows.length === 0) throw new Error('USER_NOT_FOUND');
    const user = userRows[0];
    const nowSeconds = Number(user.database_now_seconds);
    const staminaState = await recoverStamina(connection, user);

    const [bossRows] = await connection.execute(
      'SELECT * FROM bosses WHERE floor_number = ?',
      [floorNumber]
    );
    if (bossRows.length === 0) throw new Error('BOSS_NOT_FOUND');
    const boss = bossRows[0];

    if (boss.floor_number > user.highest_boss_floor) {
      throw new Error('FLOOR_NOT_CLEARED');
    }

    const [existingActive] = await connection.execute(
      `SELECT id, floor_number FROM boss_expeditions
       WHERE user_id = ? AND status = 'ACTIVE'
       LIMIT 1 FOR UPDATE`,
      [userId]
    );

    if (existingActive.length > 0) {
      throw new Error('EXPEDITION_ALREADY_ACTIVE');
    }

    const staminaPerRun = Number(boss.stamina_cost);
    const gemsPerRun = Number(boss.repeat_gems);
    if (!Number.isInteger(staminaPerRun) || staminaPerRun <= 0) {
      throw new Error('INVALID_STAMINA_COST');
    }

    const totalStaminaCost = staminaPerRun * runsCount;
    if (staminaState.stamina < totalStaminaCost) {
      await connection.commit();
      transactionStarted = false;
      return res.status(400).json({
        message: `Không đủ STA để treo ${runsCount} lượt. Cần ${totalStaminaCost} STA (hiện có ${staminaState.stamina} STA).`,
      });
    }

    const updatedStamina = staminaState.stamina - totalStaminaCost;
    await connection.execute(
      'UPDATE users SET stamina = ? WHERE id = ?',
      [updatedStamina, userId]
    );

    const endsAtSeconds = nowSeconds + runsCount * EXPEDITION_SECONDS_PER_RUN;
    const [insertResult] = await connection.execute(
      `INSERT INTO boss_expeditions (
        user_id, floor_number, runs_count, stamina_per_run, stamina_spent,
        gems_per_run, seconds_per_run, started_at, ends_at, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, FROM_UNIXTIME(?), FROM_UNIXTIME(?), 'ACTIVE')`,
      [
        userId,
        floorNumber,
        runsCount,
        staminaPerRun,
        totalStaminaCost,
        gemsPerRun,
        EXPEDITION_SECONDS_PER_RUN,
        nowSeconds,
        endsAtSeconds,
      ]
    );

    await connection.commit();
    transactionStarted = false;

    const activeExpedition = formatExpeditionRow({
      id: insertResult.insertId,
      user_id: userId,
      floor_number: floorNumber,
      boss_name: boss.name,
      boss_element: boss.element,
      runs_count: runsCount,
      stamina_per_run: staminaPerRun,
      stamina_spent: totalStaminaCost,
      gems_per_run: gemsPerRun,
      seconds_per_run: EXPEDITION_SECONDS_PER_RUN,
      started_at_seconds: nowSeconds,
      ends_at_seconds: endsAtSeconds,
    });

    return res.status(200).json({
      message: `Đã bắt đầu treo Tầng ${String(floorNumber).padStart(2, '0')} (${runsCount} lượt • -${totalStaminaCost} STA).`,
      server_now_ms: nowSeconds * 1000,
      activeExpedition,
      userState: {
        gems: Number(user.gems),
        highest_boss_floor: Number(user.highest_boss_floor),
        stamina: updatedStamina,
        stamina_updated_at_ms: staminaState.stamina_updated_at_ms,
      },
    });
  } catch (error) {
    if (transactionStarted) await connection.rollback();

    const errMap = {
      USER_NOT_FOUND: [404, 'Không tìm thấy tài khoản.'],
      BOSS_NOT_FOUND: [404, 'Tầng Boss không tồn tại.'],
      FLOOR_NOT_CLEARED: [403, 'Chỉ có thể treo viễn chinh ở tầng đã vượt qua.'],
      EXPEDITION_ALREADY_ACTIVE: [409, 'Bạn đang có một phiên viễn chinh đang chạy. Chỉ được treo tối đa 1 tầng.'],
      INVALID_STAMINA_COST: [400, 'Cấu hình thể lực tầng Boss không hợp lệ.'],
    };

    if (errMap[error.message]) {
      const [status, msg] = errMap[error.message];
      return res.status(status).json({ message: msg });
    }

    console.error('Lỗi Start Boss Expedition:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi khởi tạo viễn chinh.' });
  } finally {
    if (connection) connection.release();
  }
};

// ============================================================================
// API 4: NHẬN THƯỞNG KHI VIỄN CHINH HOÀN TẤT ĐỦ GIỜ
// ============================================================================
export const claimBossExpedition = async (req, res) => {
  const userId = Number(req.body.userId);
  if (!userId) {
    return res.status(400).json({ message: 'Định danh người dùng không hợp lệ.' });
  }

  let connection;
  let transactionStarted = false;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const [userRows] = await connection.execute(
      `SELECT id, gems, highest_boss_floor, stamina,
              UNIX_TIMESTAMP(stamina_updated_at) AS stamina_updated_at_seconds,
              UNIX_TIMESTAMP(CURRENT_TIMESTAMP) AS database_now_seconds
       FROM users WHERE id = ? FOR UPDATE`,
      [userId]
    );
    if (userRows.length === 0) throw new Error('USER_NOT_FOUND');
    const user = userRows[0];
    const nowSeconds = Number(user.database_now_seconds);
    const staminaState = await recoverStamina(connection, user);

    const [expeditionRows] = await connection.execute(
      `SELECT e.*, b.name AS boss_name,
              UNIX_TIMESTAMP(e.started_at) AS started_at_seconds,
              UNIX_TIMESTAMP(e.ends_at) AS ends_at_seconds
       FROM boss_expeditions e
       INNER JOIN bosses b ON b.floor_number = e.floor_number
       WHERE e.user_id = ? AND e.status = 'ACTIVE'
       ORDER BY e.id DESC
       LIMIT 1 FOR UPDATE`,
      [userId]
    );

    if (expeditionRows.length === 0) throw new Error('EXPEDITION_NOT_FOUND');
    const expedition = expeditionRows[0];
    const endsAtSeconds = Number(expedition.ends_at_seconds);

    if (nowSeconds < endsAtSeconds) {
      await connection.commit();
      transactionStarted = false;
      const remainingSeconds = endsAtSeconds - nowSeconds;
      return res.status(400).json({
        message: `Viễn chinh chưa hoàn tất (còn ${remainingSeconds} giây). Bạn có thể đợi hết giờ hoặc bấm Dừng & Thu hoạch sớm.`,
      });
    }

    const totalRuns = Number(expedition.runs_count);
    const gemsAwarded = totalRuns * Number(expedition.gems_per_run);
    const updatedGems = Number(user.gems) + gemsAwarded;

    await connection.execute(
      'UPDATE users SET gems = ? WHERE id = ?',
      [updatedGems, userId]
    );

    await connection.execute(
      `UPDATE boss_expeditions
       SET status = 'CLAIMED',
           completed_runs = ?,
           gems_awarded = ?,
           stamina_refunded = 0,
           resolved_at = FROM_UNIXTIME(?)
       WHERE id = ?`,
      [totalRuns, gemsAwarded, nowSeconds, expedition.id]
    );

    await connection.commit();
    transactionStarted = false;

    const floorCode = String(expedition.floor_number).padStart(2, '0');
    return res.status(200).json({
      message: `Hoàn tất viễn chinh Tầng ${floorCode} (${expedition.boss_name}) — ${totalRuns}/${totalRuns} lượt. Nhận +${gemsAwarded} GEMS!`,
      completedRuns: totalRuns,
      totalRuns,
      remainingRuns: 0,
      gemsAwarded,
      staminaRefunded: 0,
      userState: {
        gems: updatedGems,
        highest_boss_floor: Number(user.highest_boss_floor),
        stamina: staminaState.stamina,
        stamina_updated_at_ms: staminaState.stamina_updated_at_ms,
      },
    });
  } catch (error) {
    if (transactionStarted) await connection.rollback();

    const errMap = {
      USER_NOT_FOUND: [404, 'Không tìm thấy tài khoản.'],
      EXPEDITION_NOT_FOUND: [404, 'Không có phiên viễn chinh nào đang hoạt động.'],
    };

    if (errMap[error.message]) {
      const [status, msg] = errMap[error.message];
      return res.status(status).json({ message: msg });
    }

    console.error('Lỗi Claim Boss Expedition:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi nhận thưởng viễn chinh.' });
  } finally {
    if (connection) connection.release();
  }
};

// ============================================================================
// API 5: DỪNG & THU HOẠCH SỚM (NHẬN GEMS LƯỢT ĐÃ XONG + HOÀN STA LƯỢT CÒN LẠI)
// ============================================================================
export const cancelBossExpedition = async (req, res) => {
  const userId = Number(req.body.userId);
  if (!userId) {
    return res.status(400).json({ message: 'Định danh người dùng không hợp lệ.' });
  }

  let connection;
  let transactionStarted = false;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const [userRows] = await connection.execute(
      `SELECT id, gems, highest_boss_floor, stamina,
              UNIX_TIMESTAMP(stamina_updated_at) AS stamina_updated_at_seconds,
              UNIX_TIMESTAMP(CURRENT_TIMESTAMP) AS database_now_seconds
       FROM users WHERE id = ? FOR UPDATE`,
      [userId]
    );
    if (userRows.length === 0) throw new Error('USER_NOT_FOUND');
    const user = userRows[0];
    const nowSeconds = Number(user.database_now_seconds);
    const staminaState = await recoverStamina(connection, user);

    const [expeditionRows] = await connection.execute(
      `SELECT e.*, b.name AS boss_name,
              UNIX_TIMESTAMP(e.started_at) AS started_at_seconds,
              UNIX_TIMESTAMP(e.ends_at) AS ends_at_seconds
       FROM boss_expeditions e
       INNER JOIN bosses b ON b.floor_number = e.floor_number
       WHERE e.user_id = ? AND e.status = 'ACTIVE'
       ORDER BY e.id DESC
       LIMIT 1 FOR UPDATE`,
      [userId]
    );

    if (expeditionRows.length === 0) throw new Error('EXPEDITION_NOT_FOUND');
    const expedition = expeditionRows[0];

    const totalRuns = Number(expedition.runs_count);
    const secondsPerRun = Math.max(1, Number(expedition.seconds_per_run));
    const startedAtSeconds = Number(expedition.started_at_seconds);
    const elapsedSeconds = Math.max(0, nowSeconds - startedAtSeconds);

    const completedRuns = Math.min(totalRuns, Math.floor(elapsedSeconds / secondsPerRun));
    const remainingRuns = Math.max(0, totalRuns - completedRuns);

    const gemsAwarded = completedRuns * Number(expedition.gems_per_run);
    const staminaRefunded = remainingRuns * Number(expedition.stamina_per_run);

    const updatedGems = Number(user.gems) + gemsAwarded;
    const updatedStamina = Number(staminaState.stamina) + staminaRefunded; // Cho phép vượt trần 100 tạm thời
    let updatedStaminaAtMs = staminaState.stamina_updated_at_ms;

    if (updatedStamina >= STAMINA_CAP) {
      updatedStaminaAtMs = nowSeconds * 1000;
      await connection.execute(
        'UPDATE users SET gems = ?, stamina = ?, stamina_updated_at = FROM_UNIXTIME(?) WHERE id = ?',
        [updatedGems, updatedStamina, nowSeconds, userId]
      );
    } else {
      await connection.execute(
        'UPDATE users SET gems = ?, stamina = ? WHERE id = ?',
        [updatedGems, updatedStamina, userId]
      );
    }

    const nextStatus = remainingRuns === 0 ? 'CLAIMED' : 'CANCELLED';
    await connection.execute(
      `UPDATE boss_expeditions
       SET status = ?,
           completed_runs = ?,
           gems_awarded = ?,
           stamina_refunded = ?,
           resolved_at = FROM_UNIXTIME(?)
       WHERE id = ?`,
      [nextStatus, completedRuns, gemsAwarded, staminaRefunded, nowSeconds, expedition.id]
    );

    await connection.commit();
    transactionStarted = false;

    const floorCode = String(expedition.floor_number).padStart(2, '0');
    const summaryParts = [];
    if (gemsAwarded > 0) summaryParts.push(`+${gemsAwarded} GEMS`);
    if (staminaRefunded > 0) summaryParts.push(`hoàn +${staminaRefunded} STA`);

    return res.status(200).json({
      message:
        remainingRuns === 0
          ? `Tầng ${floorCode} đã chạy đủ ${totalRuns}/${totalRuns} lượt. Nhận +${gemsAwarded} GEMS!`
          : `Đã dừng viễn chinh Tầng ${floorCode} (${completedRuns}/${totalRuns} lượt hoàn thành): ${summaryParts.join(' & ')}.`,
      completedRuns,
      totalRuns,
      remainingRuns,
      gemsAwarded,
      staminaRefunded,
      userState: {
        gems: updatedGems,
        highest_boss_floor: Number(user.highest_boss_floor),
        stamina: updatedStamina,
        stamina_updated_at_ms: updatedStaminaAtMs,
      },
    });
  } catch (error) {
    if (transactionStarted) await connection.rollback();

    const errMap = {
      USER_NOT_FOUND: [404, 'Không tìm thấy tài khoản.'],
      EXPEDITION_NOT_FOUND: [404, 'Không có phiên viễn chinh nào đang hoạt động.'],
    };

    if (errMap[error.message]) {
      const [status, msg] = errMap[error.message];
      return res.status(status).json({ message: msg });
    }

    console.error('Lỗi Cancel Boss Expedition:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi dừng viễn chinh.' });
  } finally {
    if (connection) connection.release();
  }
};