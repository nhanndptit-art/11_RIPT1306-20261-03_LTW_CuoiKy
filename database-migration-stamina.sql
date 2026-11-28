USE anime_cyber_gacha;

SET @column_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'stamina_updated_at'
);
SET @sql = IF(
  @column_exists = 0,
  'ALTER TABLE users ADD COLUMN stamina_updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP AFTER stamina',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE bosses
SET stamina_cost = CASE
  WHEN floor_number BETWEEN 1 AND 3 THEN 5
  WHEN floor_number BETWEEN 4 AND 7 THEN 10
  WHEN floor_number BETWEEN 8 AND 10 THEN 15
  ELSE stamina_cost
END
WHERE floor_number BETWEEN 1 AND 10;
