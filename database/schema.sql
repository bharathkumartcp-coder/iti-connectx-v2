-- =====================================================================
-- ITI ConnectX - Unified Beneficiary Intelligence & Management Platform
-- Database Schema (MySQL 8.0+ / MariaDB 10.4+)
-- Hackathon Problem Statement: KKH-37
-- =====================================================================

CREATE DATABASE IF NOT EXISTS `iti_connectx`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `iti_connectx`;

-- Disable FK checks temporarily to allow clean re-creation when importing
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `audit_logs`;
DROP TABLE IF EXISTS `beneficiaries`;
DROP TABLE IF EXISTS `users`;
DROP TABLE IF EXISTS `itis`;

SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- Table: itis (Industrial Training Institutes)
-- ---------------------------------------------------------------------
CREATE TABLE `itis` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `code` VARCHAR(20) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `short_name` VARCHAR(50) NOT NULL,
  `district` VARCHAR(80) NOT NULL DEFAULT 'Kanyakumari',
  `address` VARCHAR(255) DEFAULT NULL,
  `contact_email` VARCHAR(120) DEFAULT NULL,
  `contact_phone` VARCHAR(25) DEFAULT NULL,
  `principal_name` VARCHAR(100) DEFAULT NULL,
  `capacity` INT NOT NULL DEFAULT 150,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_itis_code` (`code`),
  UNIQUE KEY `uq_itis_short_name` (`short_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Table: users (Role-Based Access Control accounts)
-- ---------------------------------------------------------------------
CREATE TABLE `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `full_name` VARCHAR(120) NOT NULL,
  `username` VARCHAR(60) NOT NULL,
  `email` VARCHAR(120) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('iti_admin', 'district_officer', 'super_admin') NOT NULL,
  `iti_id` INT DEFAULT NULL,
  `designation` VARCHAR(100) DEFAULT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `last_login` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_users_username` (`username`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_role` (`role`),
  KEY `idx_users_iti_id` (`iti_id`),
  CONSTRAINT `fk_users_iti`
    FOREIGN KEY (`iti_id`) REFERENCES `itis` (`id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Table: beneficiaries (SC/ST Student Beneficiary Records)
-- ---------------------------------------------------------------------
CREATE TABLE `beneficiaries` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `student_id` VARCHAR(30) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `iti_id` INT NOT NULL,
  `admission_number` VARCHAR(40) NOT NULL,
  `gender` ENUM('Male', 'Female', 'Other') NOT NULL,
  `category` ENUM('SC', 'ST') NOT NULL,
  `course` VARCHAR(100) NOT NULL,
  `academic_year` VARCHAR(20) NOT NULL,
  `beneficiary_status` ENUM(
    'Active',
    'Pending Verification',
    'Approved',
    'Disbursed',
    'Completed',
    'Inactive'
  ) NOT NULL DEFAULT 'Pending Verification',
  `date_of_birth` DATE DEFAULT NULL,
  `phone` VARCHAR(20) DEFAULT NULL,
  `email` VARCHAR(120) DEFAULT NULL,
  `guardian_name` VARCHAR(120) DEFAULT NULL,
  `scheme_name` VARCHAR(120) NOT NULL DEFAULT 'Post-Matric SC/ST Scholarship & Stipend',
  `scholarship_amount` DECIMAL(10, 2) NOT NULL DEFAULT 12000.00,
  `remarks` TEXT DEFAULT NULL,
  `dbt_reference` VARCHAR(60) DEFAULT NULL,
  `reviewed_by` INT DEFAULT NULL,
  `reviewed_at` DATETIME DEFAULT NULL,
  `created_by` INT DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_beneficiaries_student_id` (`student_id`),
  UNIQUE KEY `uq_beneficiaries_admission_number` (`admission_number`),
  KEY `idx_beneficiaries_iti_id` (`iti_id`),
  KEY `idx_beneficiaries_category` (`category`),
  KEY `idx_beneficiaries_course` (`course`),
  KEY `idx_beneficiaries_academic_year` (`academic_year`),
  KEY `idx_beneficiaries_status` (`beneficiary_status`),
  KEY `idx_beneficiaries_gender` (`gender`),
  CONSTRAINT `fk_beneficiaries_iti`
    FOREIGN KEY (`iti_id`) REFERENCES `itis` (`id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT `fk_beneficiaries_reviewed_by`
    FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT `fk_beneficiaries_created_by`
    FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Table: audit_logs (Real-time activity & approval history)
-- ---------------------------------------------------------------------
CREATE TABLE `audit_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT DEFAULT NULL,
  `actor_name` VARCHAR(120) NOT NULL,
  `actor_role` VARCHAR(40) NOT NULL,
  `iti_id` INT DEFAULT NULL,
  `action` VARCHAR(60) NOT NULL,
  `entity_type` VARCHAR(40) NOT NULL,
  `entity_id` INT DEFAULT NULL,
  `summary` VARCHAR(255) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_audit_created_at` (`created_at`),
  KEY `idx_audit_iti_id` (`iti_id`),
  KEY `idx_audit_entity` (`entity_type`, `entity_id`),
  CONSTRAINT `fk_audit_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT `fk_audit_iti`
    FOREIGN KEY (`iti_id`) REFERENCES `itis` (`id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
