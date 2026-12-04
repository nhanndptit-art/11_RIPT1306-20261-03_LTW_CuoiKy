-- Migration cho tính năng Tutorial hướng dẫn đầu game
-- Tách bảng riêng, không ALTER bảng users đang dùng chung

CREATE TABLE IF NOT EXISTS user_tutorials (
    user_id INT PRIMARY KEY,
    status ENUM('IN_PROGRESS', 'COMPLETED', 'SKIPPED') NOT NULL DEFAULT 'IN_PROGRESS',
    current_step TINYINT UNSIGNED NOT NULL DEFAULT 0,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL DEFAULT NULL,
    CONSTRAINT fk_user_tutorials_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
