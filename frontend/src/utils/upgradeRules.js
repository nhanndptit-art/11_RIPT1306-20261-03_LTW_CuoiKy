
export const MAX_STAR_LEVEL = 5;

// Số thẻ nguyên liệu bị tiêu hao theo độ hiếm
export const UPGRADE_COSTS = {
  Legendary: 1,
  Epic: 2,
  Rare: 3,
  Common: 4,
};

// Xác suất nâng cấp theo cấp sao hiện tại
export const UPGRADE_RATES = {
  1: 100,
  2: 75,
  3: 50,
  4: 25,
};

// Tính chỉ số theo cấp sao
export const calculateStat = (baseStat, starLevel = 1) => {
  const multiplier = 1 + (starLevel - 1) * 0.2;
  return Math.round(baseStat * multiplier);
};

// Lấy thông tin điều kiện nâng sao
export const getUpgradeInfo = (card) => {
  const starLevel = Number(card.star_level) || 1;
  const quantity = Number(card.quantity) || 0;
  const cost = UPGRADE_COSTS[card.rarity];

  const isSupported = cost !== undefined;
  const isMaxStar = starLevel >= MAX_STAR_LEVEL;

  const required = isSupported ? cost + 1 : null;

  const successRate = UPGRADE_RATES[starLevel] ?? 0;

  const canUpgrade =
    isSupported &&
    !isMaxStar &&
    successRate > 0 &&
    quantity >= required;

  return {
    starLevel,
    quantity,
    cost,
    required,
    successRate,
    isSupported,
    isMaxStar,
    canUpgrade,
  };
};
