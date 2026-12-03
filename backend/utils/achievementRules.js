export const COLLECTION_RARITIES = [
  'Epic',
  'Legendary',
  'Secret',
];

export const ACHIEVEMENTS = [
  {
    key: 'collector_1',
    name: 'Nhà sưu tầm I',
    target: 3,
    minStar: 1,
    chest: 'Bronze',
    gems: 100,
    cardCount: 1,
  },
  {
    key: 'collector_2',
    name: 'Nhà sưu tầm II',
    target: 5,
    minStar: 1,
    chest: 'Silver',
    gems: 200,
    cardCount: 2,
  },
  {
    key: 'upgrade_1',
    name: 'Bậc thầy nâng cấp I',
    target: 3,
    minStar: 2,
    chest: 'Gold',
    gems: 350,
    cardCount: 3,
  },
  {
    key: 'upgrade_2',
    name: 'Bậc thầy nâng cấp II',
    target: 3,
    minStar: 3,
    chest: 'Epic',
    gems: 500,
    cardCount: 4,
  },
  {
    key: 'upgrade_3',
    name: 'Bậc thầy nâng cấp III',
    target: 3,
    minStar: 4,
    chest: 'Legendary',
    gems: 750,
    cardCount: 5,
  },
  {
    key: 'upgrade_4',
    name: 'Nhà sưu tầm tối thượng',
    target: 3,
    minStar: 5,
    chest: 'Mythic',
    gems: 1500,
    cardCount: 10,
  },
];

export const CHEST_RATES = {
  Bronze: {
    Common: 600,
    Rare: 300,
    Epic: 95,
    Legendary: 5,
  },

  Silver: {
    Common: 45,
    Rare: 35,
    Epic: 19,
    Legendary: 1,
  },

  Gold: {
    Common: 25,
    Rare: 45,
    Epic: 25,
    Legendary: 5,
  },

  Epic: {
    Common: 10,
    Rare: 40,
    Epic: 40,
    Legendary: 10,
  },

  Legendary: {
    Common: 0,
    Rare: 25,
    Epic: 55,
    Legendary: 20,
  },

  Mythic: {
    Common: 0,
    Rare: 10,
    Epic: 60,
    Legendary: 30,
  },
};

export const getAchievement = (key) =>
  ACHIEVEMENTS.find((item) => item.key === key);
