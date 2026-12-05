
SET NAMES utf8mb4;
START TRANSACTION;

CREATE TABLE `users` (
  `user_id` int(11) NOT NULL AUTO_INCREMENT,
  `user_name` varchar(70) NOT NULL,
  `user_email` varchar(255) NOT NULL,
  `user_password` varchar(500) NOT NULL,
  `user_consent` tinyint(1) NOT NULL,
  `user_consent_change_date` datetime DEFAULT NULL,
  `user_registration_date` timestamp NOT NULL DEFAULT current_timestamp(),
  `user_isValid` tinyint(1) NOT NULL DEFAULT 0,
  `user_isAdmin` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `user_email` (`user_email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `validation_codes` (
  `validation_id` int(11) NOT NULL AUTO_INCREMENT,
  `validation_code` varchar(16) NOT NULL,
  `validation_isUsed` tinyint(1) NOT NULL DEFAULT 0,
  `validation_forUser` int(11) NOT NULL,
  PRIMARY KEY (`validation_id`),
  KEY `validation_forUser` (`validation_forUser`),
  CONSTRAINT `validation_codes_ibfk_1` FOREIGN KEY (`validation_forUser`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `password_resets` (
  `reset_id` int(11) NOT NULL AUTO_INCREMENT,
  `email` varchar(255) NOT NULL,
  `reset_code` char(64) NOT NULL,
  `attempts` int(11) NOT NULL DEFAULT 0,
  `is_used` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `expires_at` datetime NOT NULL,
  PRIMARY KEY (`reset_id`),
  KEY `email_active` (`email`, `is_used`, `expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `problems` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `problem` varchar(50) NOT NULL,
  `difficulty` enum('Easy','Medium','Hard') NOT NULL,
  `collects_biometrics` tinyint(1) NOT NULL DEFAULT 1,
  `is_calibration` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `problem` (`problem`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `problem_details` (
  `id` int(11) NOT NULL,
  `description` text DEFAULT NULL,
  `input` text DEFAULT NULL,
  `output` text DEFAULT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `problem_details_ibfk_1` FOREIGN KEY (`id`) REFERENCES `problems` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `problem_details_en` (
  `id` int(11) NOT NULL,
  `description` text DEFAULT NULL,
  `input` text DEFAULT NULL,
  `output` text DEFAULT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `problem_details_en_ibfk_1` FOREIGN KEY (`id`) REFERENCES `problems` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `problem_examples` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `problem_id` int(11) NOT NULL,
  `example_input` text DEFAULT NULL,
  `example_output` text DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `problem_id` (`problem_id`),
  CONSTRAINT `problem_examples_ibfk_1` FOREIGN KEY (`problem_id`) REFERENCES `problems` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `problem_starter_code` (
  `problem_id` int(11) NOT NULL,
  `starter_code_py` text DEFAULT NULL,
  `starter_code_java` text DEFAULT NULL,
  `starter_code_c` text DEFAULT NULL,
  PRIMARY KEY (`problem_id`),
  CONSTRAINT `problem_starter_code_ibfk_1` FOREIGN KEY (`problem_id`) REFERENCES `problems` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `tags` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(50) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `problem_tags` (
  `problem_id` int(11) NOT NULL,
  `tag_id` int(11) NOT NULL,
  PRIMARY KEY (`problem_id`,`tag_id`),
  KEY `tag_id` (`tag_id`),
  CONSTRAINT `problem_tags_ibfk_1` FOREIGN KEY (`problem_id`) REFERENCES `problems` (`id`) ON DELETE CASCADE,
  CONSTRAINT `problem_tags_ibfk_2` FOREIGN KEY (`tag_id`) REFERENCES `tags` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `user_problem_status` (
  `user_id` int(11) NOT NULL,
  `problem_id` int(11) NOT NULL,
  `status` enum('Unsolved','Solved') NOT NULL DEFAULT 'Unsolved',
  `code` text NOT NULL,
  `solved_on` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`,`problem_id`),
  KEY `problem_id` (`problem_id`),
  CONSTRAINT `user_problem_status_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `user_problem_status_ibfk_2` FOREIGN KEY (`problem_id`) REFERENCES `problems` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `keystroke_batches` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `problem_id` int(11) NOT NULL,
  `session_id` varchar(64) NOT NULL,
  `language` varchar(16) NOT NULL,
  `event_count` int(11) NOT NULL,
  `events` longtext NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `user_problem` (`user_id`, `problem_id`),
  KEY `session_id` (`session_id`),
  KEY `problem_id` (`problem_id`),
  CONSTRAINT `keystroke_batches_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `keystroke_batches_ibfk_2` FOREIGN KEY (`problem_id`) REFERENCES `problems` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `supervised_sessions` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `opened_by` int(11) NOT NULL,
  `join_code` char(6) NOT NULL,
  `opened_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `closed_at` timestamp NULL DEFAULT NULL,
  `open_flag` tinyint(1) GENERATED ALWAYS AS (IF(`closed_at` IS NULL, 1, NULL)) PERSISTENT,
  PRIMARY KEY (`id`),
  UNIQUE KEY `one_open_session` (`open_flag`),
  KEY `join_code` (`join_code`, `closed_at`),
  CONSTRAINT `supervised_sessions_ibfk_1` FOREIGN KEY (`opened_by`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `supervised_participants` (
  `session_id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `joined_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `removed` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`session_id`, `user_id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `supervised_participants_ibfk_1` FOREIGN KEY (`session_id`) REFERENCES `supervised_sessions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `supervised_participants_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `typing_samples` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `problem_id` int(11) NOT NULL,
  `kind` enum('calibration','task','retest') NOT NULL,
  `supervised_session_id` int(11) DEFAULT NULL,
  `retest_for_review_id` int(11) DEFAULT NULL,
  `language` varchar(16) NOT NULL,
  `feature_version` int(11) NOT NULL,
  `features` longtext DEFAULT NULL,
  `keystroke_count` int(11) NOT NULL DEFAULT 0,
  `code_length` int(11) NOT NULL DEFAULT 0,
  `starter_length` int(11) NOT NULL DEFAULT 0,
  `status` enum('pending','done','skipped') NOT NULL DEFAULT 'pending',
  `last_batch_id` bigint(20) DEFAULT NULL,
  `in_profile` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `user_problem` (`user_id`, `problem_id`),
  KEY `status_created` (`status`, `created_at`),
  KEY `problem_id` (`problem_id`),
  CONSTRAINT `typing_samples_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `typing_samples_ibfk_2` FOREIGN KEY (`problem_id`) REFERENCES `problems` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `typing_profiles` (
  `user_id` int(11) NOT NULL,
  `feature_version` int(11) NOT NULL,
  `profile` longtext NOT NULL,
  `threshold` double NOT NULL,
  `sample_count` int(11) NOT NULL DEFAULT 0,
  `calibration_count` int(11) NOT NULL DEFAULT 0,
  `calibration_keystrokes` int(11) NOT NULL DEFAULT 0,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  CONSTRAINT `typing_profiles_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `typing_reviews` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `sample_id` int(11) NOT NULL,
  `score` double DEFAULT NULL,
  `verdict` enum('match','uncertain','suspicious','insufficient') NOT NULL,
  `explanation` longtext DEFAULT NULL,
  `status` enum('open','retest_pending','closed') NOT NULL DEFAULT 'open',
  `decision` enum('confirmed_own','retest','other') DEFAULT NULL,
  `note` text DEFAULT NULL,
  `retest_problem_id` int(11) DEFAULT NULL,
  `decided_by` int(11) DEFAULT NULL,
  `decided_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `sample_id` (`sample_id`),
  KEY `status` (`status`),
  CONSTRAINT `typing_reviews_ibfk_1` FOREIGN KEY (`sample_id`) REFERENCES `typing_samples` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `typing_review_decisions` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `review_id` int(11) NOT NULL,
  `decision` enum('confirmed_own','retest','other','closed') NOT NULL,
  `note` text DEFAULT NULL,
  `retest_problem_id` int(11) DEFAULT NULL,
  `decided_by` int(11) DEFAULT NULL,
  `decided_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `review_id` (`review_id`, `decided_at`),
  KEY `decided_by` (`decided_by`),
  CONSTRAINT `typing_review_decisions_ibfk_1` FOREIGN KEY (`review_id`) REFERENCES `typing_reviews` (`id`) ON DELETE CASCADE,
  CONSTRAINT `typing_review_decisions_ibfk_2` FOREIGN KEY (`decided_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

COMMIT;
