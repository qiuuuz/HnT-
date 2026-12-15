-- ============================================================
-- HnT Couple Space — Laragon MySQL 8 Database Schema
-- Database: hnt_couple_space
-- ============================================================

CREATE DATABASE IF NOT EXISTS `hnt_couple_space`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `hnt_couple_space`;

-- 1. Pasangan (1-on-1 Laki-laki <-> Perempuan) + Tanggal Jadian
CREATE TABLE IF NOT EXISTS `couple_pairs` (
  `id` VARCHAR(64) PRIMARY KEY,
  `name` VARCHAR(120) NOT NULL DEFAULT 'Ruang Kita',
  `start_date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `status` ENUM('active', 'suspended') NOT NULL DEFAULT 'active',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Akun User (Email unik, gender permanen, password & PIN terenkripsi scrypt)
CREATE TABLE IF NOT EXISTS `accounts` (
  `email` VARCHAR(191) PRIMARY KEY,
  `name` VARCHAR(80) NOT NULL,
  `gender` ENUM('male', 'female') NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL DEFAULT '',
  `pin_hash` VARCHAR(255) NULL,
  `provider` ENUM('email', 'google') NOT NULL DEFAULT 'google',
  `pair_id` VARCHAR(64) NULL,
  `partner_email` VARCHAR(191) NULL,
  `pending_pair_hash` VARCHAR(64) NULL UNIQUE,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_accounts_pair_id` (`pair_id`),
  CONSTRAINT `fk_accounts_pair` FOREIGN KEY (`pair_id`) REFERENCES `couple_pairs`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Avatar Wardrobe & Milestone Shop per User
CREATE TABLE IF NOT EXISTS `partner_wardrobes` (
  `owner_id` VARCHAR(191) PRIMARY KEY,
  `avatar_mode` ENUM('original', 'wardrobe') NOT NULL DEFAULT 'original',
  `equipped_json` JSON NOT NULL,
  `owned_items_json` JSON NOT NULL,
  `coins` INT NOT NULL DEFAULT 150,
  `last_daily_claim` DATE NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Catatan Berdua
CREATE TABLE IF NOT EXISTS `notes` (
  `id` VARCHAR(64) PRIMARY KEY,
  `author_key` ENUM('partner_a', 'partner_b') NOT NULL,
  `title` VARCHAR(160) NOT NULL DEFAULT '',
  `content` TEXT NOT NULL,
  `mood` VARCHAR(32) NOT NULL DEFAULT '01-happy',
  `color_variant` ENUM('lily', 'cream', 'sage', 'blush') NOT NULL DEFAULT 'cream',
  `is_pinned` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_notes_pinned_created` (`is_pinned` DESC, `created_at` DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Folder Kategori Galeri (dengan Mutual Delete)
CREATE TABLE IF NOT EXISTS `folders` (
  `id` VARCHAR(64) PRIMARY KEY,
  `name` VARCHAR(120) NOT NULL,
  `created_by` ENUM('partner_a', 'partner_b') NOT NULL,
  `delete_requested_by` ENUM('partner_a', 'partner_b') NULL,
  `delete_requested_at` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Foto Galeri (dengan Mutual Delete)
CREATE TABLE IF NOT EXISTS `photos` (
  `id` VARCHAR(64) PRIMARY KEY,
  `folder_id` VARCHAR(64) NULL,
  `storage_path` VARCHAR(255) NOT NULL,
  `caption` VARCHAR(255) NOT NULL DEFAULT '',
  `taken_at` DATE NULL,
  `uploaded_by` ENUM('partner_a', 'partner_b') NOT NULL,
  `delete_requested_by` ENUM('partner_a', 'partner_b') NULL,
  `delete_requested_at` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_photos_folder_created` (`folder_id`, `created_at` DESC),
  CONSTRAINT `fk_photos_folder` FOREIGN KEY (`folder_id`) REFERENCES `folders`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Riwayat Sinyal Kangen / Peluk / Emoji
CREATE TABLE IF NOT EXISTS `pings` (
  `id` VARCHAR(64) PRIMARY KEY,
  `sender_key` ENUM('partner_a', 'partner_b') NOT NULL,
  `emoji` VARCHAR(16) NOT NULL,
  `label` VARCHAR(64) NOT NULL,
  `expression` VARCHAR(32) NOT NULL DEFAULT '03-kangen',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_pings_created` (`created_at` DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Rate-Limit Login PIN / Password / Dev
CREATE TABLE IF NOT EXISTS `login_attempts` (
  `ip_hash` VARCHAR(128) PRIMARY KEY,
  `failed_count` INT NOT NULL DEFAULT 0,
  `locked_until` DATETIME NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Web Push Notification Subscriptions
CREATE TABLE IF NOT EXISTS `push_subscriptions` (
  `id` VARCHAR(64) PRIMARY KEY,
  `partner_key` ENUM('partner_a', 'partner_b') NOT NULL,
  `endpoint` VARCHAR(512) NOT NULL UNIQUE,
  `p256dh` VARCHAR(255) NOT NULL,
  `auth` VARCHAR(255) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Log Aktivitas Privasi-Aman (Metadata Only — tanpa PIN/catatan/foto)
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` VARCHAR(64) PRIMARY KEY,
  `space_id` VARCHAR(64) NULL,
  `actor_email` VARCHAR(191) NOT NULL DEFAULT 'system',
  `event_type` VARCHAR(64) NOT NULL,
  `summary` VARCHAR(255) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_audit_logs_created` (`created_at` DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Public Space "Kirim Lagu" ala SendTheSong
CREATE TABLE IF NOT EXISTS `song_messages` (
  `id` VARCHAR(64) PRIMARY KEY,
  `recipient_name` VARCHAR(80) NOT NULL,
  `sender_name` VARCHAR(80) NOT NULL DEFAULT 'Anonim',
  `message` TEXT NOT NULL,
  `song_title` VARCHAR(140) NOT NULL,
  `song_artist` VARCHAR(120) NOT NULL,
  `song_url` VARCHAR(255) NULL,
  `card_theme` ENUM('lily', 'cream', 'sage', 'sky') NOT NULL DEFAULT 'lily',
  `likes_count` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_song_recipient` (`recipient_name`),
  INDEX `idx_song_created` (`created_at` DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed default couple pair (Fikry & Tania)
INSERT IGNORE INTO `couple_pairs` (`id`, `name`, `start_date`, `status`)
VALUES ('pair-hnt-default', 'Ruang Fikry & Tania', '2024-05-12 00:00:00', 'active');
