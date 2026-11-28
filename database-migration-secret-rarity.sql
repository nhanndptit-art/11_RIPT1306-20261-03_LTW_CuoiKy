USE anime_cyber_gacha;

ALTER TABLE cards
  MODIFY COLUMN rarity
    ENUM('Common', 'Rare', 'Epic', 'Legendary', 'Secret')
    COLLATE utf8mb4_unicode_ci NOT NULL;

-- Giới hạn cập nhật đúng ba thẻ NAN đã được chỉ định.
UPDATE cards
SET rarity = 'Secret'
WHERE id IN (15, 16, 17)
  AND element = 'NAN';

-- API quản trị giới hạn Secret theo ID; MySQL CHECK không thể tham chiếu cột AUTO_INCREMENT.
SELECT id, name, element, rarity
FROM cards
WHERE id IN (15, 16, 17)
ORDER BY id;
