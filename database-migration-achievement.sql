CREATE TABLE IF NOT EXISTS user_achievements (
    id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    achievement_key VARCHAR(64) NOT NULL,
    claimed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    opened_at TIMESTAMP NULL DEFAULT NULL,
    reward_results JSON DEFAULT NULL,

    PRIMARY KEY (id),

    UNIQUE KEY uq_user_achievement (
        user_id,
        achievement_key
    ),

    CONSTRAINT fk_achievement_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE

) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_unicode_ci;