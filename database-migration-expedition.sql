-- Migration an toàn cho tính năng Treo ải Viễn chinh (Aiven Cloud)
-- Không ALTER bảng users hay bosses đang dùng chung

CREATE TABLE IF NOT EXISTS boss_expeditions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    floor_number INT NOT NULL,
    runs_count INT NOT NULL,
    stamina_per_run INT NOT NULL,
    stamina_spent INT NOT NULL,
    gems_per_run INT NOT NULL,
    seconds_per_run INT NOT NULL DEFAULT 60,
    started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ends_at TIMESTAMP NOT NULL,
    status ENUM('ACTIVE', 'CLAIMED', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE',
    completed_runs INT NOT NULL DEFAULT 0,
    gems_awarded INT NOT NULL DEFAULT 0,
    stamina_refunded INT NOT NULL DEFAULT 0,
    resolved_at TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_expedition_user_status (user_id, status),
    CONSTRAINT fk_expedition_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_expedition_boss_floor
        FOREIGN KEY (floor_number) REFERENCES bosses(floor_number) ON DELETE RESTRICT
);