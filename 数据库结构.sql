
/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
DROP TABLE IF EXISTS `answer_files`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `answer_files` (
  `id` int NOT NULL AUTO_INCREMENT,
  `answer_no` varchar(32) DEFAULT NULL,
  `url` varchar(255) DEFAULT NULL,
  `name` varchar(128) DEFAULT NULL,
  `kind` varchar(16) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_answer_files_answer` (`answer_no`),
  CONSTRAINT `fk_answer_files_answer` FOREIGN KEY (`answer_no`) REFERENCES `answers` (`no`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `answers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `answers` (
  `no` varchar(32) NOT NULL,
  `student` varchar(64) DEFAULT NULL,
  `exam` varchar(128) DEFAULT NULL,
  `time` varchar(32) DEFAULT NULL,
  `objective` int DEFAULT NULL,
  `subjective` int DEFAULT NULL,
  `score` int DEFAULT NULL,
  `comment` text,
  `status` varchar(16) DEFAULT NULL,
  `publish` tinyint DEFAULT '0',
  `video_url` varchar(255) DEFAULT '',
  `video_name` varchar(128) DEFAULT '',
  `content` text,
  PRIMARY KEY (`no`),
  KEY `fk_answers_student` (`student`),
  KEY `fk_answers_exam` (`exam`),
  CONSTRAINT `fk_answers_exam` FOREIGN KEY (`exam`) REFERENCES `exams` (`name`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_answers_student` FOREIGN KEY (`student`) REFERENCES `users` (`name`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `cert_tpl`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cert_tpl` (
  `id` varchar(32) NOT NULL,
  `name` varchar(128) DEFAULT NULL,
  `color` varchar(16) DEFAULT NULL,
  `def` tinyint DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `idx_cert_tpl_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `certs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `certs` (
  `no` varchar(32) NOT NULL,
  `student` varchar(64) DEFAULT NULL,
  `type` varchar(128) DEFAULT NULL,
  `time` varchar(32) DEFAULT NULL,
  PRIMARY KEY (`no`),
  KEY `fk_certs_type` (`type`),
  KEY `fk_certs_student` (`student`),
  CONSTRAINT `fk_certs_student` FOREIGN KEY (`student`) REFERENCES `users` (`name`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_certs_type` FOREIGN KEY (`type`) REFERENCES `cert_tpl` (`name`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `chat_messages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `chat_messages` (
  `id` int NOT NULL AUTO_INCREMENT,
  `chat_id` int DEFAULT NULL,
  `from` varchar(16) DEFAULT NULL,
  `text` text,
  `time` varchar(32) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_chat_messages_chat` (`chat_id`),
  CONSTRAINT `fk_chat_messages_chat` FOREIGN KEY (`chat_id`) REFERENCES `chats` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `chats`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `chats` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(64) DEFAULT NULL,
  `bind` varchar(64) DEFAULT NULL,
  `last` text,
  `unread` int DEFAULT NULL,
  `kind` varchar(8) DEFAULT '单聊',
  `members` varchar(512) DEFAULT '',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `classes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `classes` (
  `id` varchar(32) NOT NULL,
  `name` varchar(128) DEFAULT NULL,
  `teacher` varchar(64) DEFAULT NULL,
  `students` int DEFAULT NULL,
  `plan` varchar(16) DEFAULT NULL,
  `progress` int DEFAULT NULL,
  `status` varchar(16) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_classes_teacher` (`teacher`),
  CONSTRAINT `fk_classes_teacher` FOREIGN KEY (`teacher`) REFERENCES `users` (`name`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `courses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `courses` (
  `id` varchar(32) NOT NULL,
  `name` varchar(128) DEFAULT NULL,
  `teacher` varchar(64) DEFAULT NULL,
  `students` int DEFAULT NULL,
  `lessons` int DEFAULT NULL,
  `status` varchar(16) DEFAULT NULL,
  `video_url` varchar(255) DEFAULT '',
  `video_name` varchar(128) DEFAULT '',
  PRIMARY KEY (`id`),
  KEY `idx_courses_name` (`name`),
  KEY `fk_courses_teacher` (`teacher`),
  CONSTRAINT `fk_courses_teacher` FOREIGN KEY (`teacher`) REFERENCES `users` (`name`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `exams`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `exams` (
  `id` varchar(32) NOT NULL,
  `name` varchar(128) DEFAULT NULL,
  `type` varchar(16) DEFAULT NULL,
  `deadline` varchar(32) DEFAULT NULL,
  `submit` int DEFAULT NULL,
  `total` int DEFAULT NULL,
  `status` varchar(16) DEFAULT NULL,
  `note` varchar(512) DEFAULT '',
  `file_url` varchar(255) DEFAULT '',
  `file_name` varchar(128) DEFAULT '',
  `paper` varchar(16) DEFAULT '客观+主观',
  PRIMARY KEY (`id`),
  KEY `idx_exams_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `finance`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `finance` (
  `id` int NOT NULL AUTO_INCREMENT,
  `type` varchar(16) DEFAULT NULL,
  `category` varchar(32) DEFAULT NULL,
  `item` varchar(128) DEFAULT NULL,
  `amount` decimal(10,2) DEFAULT NULL,
  `date` varchar(32) DEFAULT NULL,
  `related` varchar(64) DEFAULT NULL,
  `status` varchar(16) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `invite_code`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `invite_code` (
  `id` int NOT NULL AUTO_INCREMENT,
  `role` varchar(32) DEFAULT NULL,
  `code` varchar(32) DEFAULT NULL,
  `remark` varchar(128) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `logs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `time` varchar(32) DEFAULT NULL,
  `account` varchar(64) DEFAULT NULL,
  `event` text,
  `src` varchar(64) DEFAULT NULL,
  `level` varchar(16) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=126 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `messages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `messages` (
  `id` int NOT NULL AUTO_INCREMENT,
  `title` varchar(128) DEFAULT NULL,
  `target` varchar(64) DEFAULT NULL,
  `body` text,
  `time` varchar(32) DEFAULT NULL,
  `status` varchar(16) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `reports`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `reports` (
  `id` int NOT NULL AUTO_INCREMENT,
  `student` varchar(64) DEFAULT NULL,
  `course` varchar(128) DEFAULT NULL,
  `progress` int DEFAULT NULL,
  `done` varchar(16) DEFAULT NULL,
  `avg` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_reports_student` (`student`),
  KEY `fk_reports_course` (`course`),
  CONSTRAINT `fk_reports_course` FOREIGN KEY (`course`) REFERENCES `courses` (`name`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_reports_student` FOREIGN KEY (`student`) REFERENCES `users` (`name`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `account` varchar(64) NOT NULL,
  `pass` varchar(255) NOT NULL,
  `name` varchar(64) NOT NULL,
  `role` varchar(32) DEFAULT NULL,
  `dept` varchar(128) DEFAULT NULL,
  `status` varchar(16) DEFAULT NULL,
  `last` varchar(32) DEFAULT NULL,
  PRIMARY KEY (`account`),
  KEY `idx_users_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

