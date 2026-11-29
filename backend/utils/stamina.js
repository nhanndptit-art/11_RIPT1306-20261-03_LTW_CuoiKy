const STAMINA_CAP = 100;
const RECOVERY_INTERVAL_SECONDS = 5 * 60;

export const recoverStamina = async (connection, user) => {
  const nowSeconds = Number(user.database_now_seconds);
  const lastRecoverySeconds = Number(user.stamina_updated_at_seconds);
  const currentStamina = Number(user.stamina);
  const elapsedSeconds = Math.max(0, nowSeconds - lastRecoverySeconds);

  let stamina = currentStamina;
  let staminaUpdatedAtSeconds = nowSeconds;

  // Chỉ tự động hồi khi đang dưới trần 100 STA; nếu vượt trần tạm thời thì giữ nguyên
  if (currentStamina < STAMINA_CAP) {
    const recoveredPoints = Math.floor(elapsedSeconds / RECOVERY_INTERVAL_SECONDS);
    stamina = Math.min(STAMINA_CAP, currentStamina + recoveredPoints);
    staminaUpdatedAtSeconds =
      stamina >= STAMINA_CAP
        ? nowSeconds
        : lastRecoverySeconds + recoveredPoints * RECOVERY_INTERVAL_SECONDS;
  }

  await connection.execute(
    'UPDATE users SET stamina = ?, stamina_updated_at = FROM_UNIXTIME(?) WHERE id = ?',
    [stamina, staminaUpdatedAtSeconds, user.id]
  );

  return {
    stamina,
    stamina_updated_at_ms: staminaUpdatedAtSeconds * 1000,
  };
};