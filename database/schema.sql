CREATE DATABASE IF NOT EXISTS lux_drive_db CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE lux_drive_db;

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  phone VARCHAR(24),
  password_hash VARCHAR(192) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  verified_at DATETIME(3),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
);
CREATE TABLE IF NOT EXISTS admins (
  user_id CHAR(36) PRIMARY KEY,
  mfa_secret VARCHAR(180),
  mfa_counter BIGINT NOT NULL DEFAULT -1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT admin_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS cities (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(96) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL UNIQUE,
  image VARCHAR(450),
  popular_order TINYINT UNSIGNED,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX city_directory (active, name)
);
CREATE TABLE IF NOT EXISTS vehicle_categories (
  id VARCHAR(30) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
);
CREATE TABLE IF NOT EXISTS vehicles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(96) NOT NULL UNIQUE,
  category_id VARCHAR(30) NOT NULL,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(900) NOT NULL,
  seats TINYINT UNSIGNED,
  fuel ENUM('petrol','diesel','hybrid','electric','cng'),
  transmission ENUM('manual','automatic'),
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT vehicle_category FOREIGN KEY (category_id) REFERENCES vehicle_categories(id),
  INDEX vehicle_browse (active, is_sample, category_id, name),
  CHECK (seats IS NULL OR seats BETWEEN 1 AND 60)
);
CREATE TABLE IF NOT EXISTS vehicle_images (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT UNSIGNED NOT NULL,
  path VARCHAR(450) NOT NULL,
  alt VARCHAR(180) NOT NULL,
  position SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT image_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
  UNIQUE (vehicle_id, position)
);
CREATE TABLE IF NOT EXISTS vehicle_locations (
  vehicle_id INT UNSIGNED NOT NULL,
  city_id INT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (vehicle_id, city_id),
  CONSTRAINT location_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
  CONSTRAINT location_city FOREIGN KEY (city_id) REFERENCES cities(id),
  INDEX location_lookup (city_id, vehicle_id)
);
CREATE TABLE IF NOT EXISTS rental_rates (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT UNSIGNED NOT NULL,
  city_id INT UNSIGNED NOT NULL,
  hours SMALLINT UNSIGNED NOT NULL,
  price INT UNSIGNED NOT NULL,
  included_km SMALLINT UNSIGNED,
  extra_km_rate SMALLINT UNSIGNED,
  deposit INT UNSIGNED,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT rate_location FOREIGN KEY (vehicle_id, city_id) REFERENCES vehicle_locations(vehicle_id, city_id) ON DELETE CASCADE,
  UNIQUE (vehicle_id, city_id, hours),
  INDEX rate_filter (city_id, hours, price),
  CHECK (hours IN (8,12,24)),
  CHECK (price > 0)
);
CREATE TABLE IF NOT EXISTS vehicle_availability (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT UNSIGNED NOT NULL,
  city_id INT UNSIGNED NOT NULL,
  starts_at DATETIME(3) NOT NULL,
  ends_at DATETIME(3) NOT NULL,
  verified_by CHAR(36),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT availability_location FOREIGN KEY (vehicle_id, city_id) REFERENCES vehicle_locations(vehicle_id, city_id),
  CONSTRAINT availability_admin FOREIGN KEY (verified_by) REFERENCES admins(user_id) ON DELETE SET NULL,
  INDEX availability_window (vehicle_id, city_id, starts_at, ends_at),
  CHECK (ends_at > starts_at)
);
CREATE TABLE IF NOT EXISTS enquiries (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reference CHAR(36) NOT NULL UNIQUE,
  user_id CHAR(36) NOT NULL,
  vehicle_id INT UNSIGNED NOT NULL,
  city_id INT UNSIGNED NOT NULL,
  destination_id INT UNSIGNED,
  customer_name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL,
  phone VARCHAR(24) NOT NULL,
  pickup_at DATETIME(3) NOT NULL,
  return_at DATETIME(3) NOT NULL,
  hours SMALLINT UNSIGNED NOT NULL,
  requirements VARCHAR(1500) NOT NULL DEFAULT '',
  status ENUM('received','reviewing','declined','approved') NOT NULL DEFAULT 'received',
  email_status ENUM('unconfigured','pending','accepted','failed') NOT NULL DEFAULT 'unconfigured',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT enquiry_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT enquiry_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  CONSTRAINT enquiry_city FOREIGN KEY (city_id) REFERENCES cities(id),
  CONSTRAINT enquiry_destination FOREIGN KEY (destination_id) REFERENCES cities(id),
  INDEX enquiries_history (user_id, created_at, id),
  INDEX enquiries_queue (status, created_at, id),
  CHECK (return_at > pickup_at)
);
CREATE TABLE IF NOT EXISTS bookings (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  enquiry_id INT UNSIGNED NOT NULL UNIQUE,
  vehicle_id INT UNSIGNED NOT NULL,
  city_id INT UNSIGNED NOT NULL,
  pickup_at DATETIME(3) NOT NULL,
  return_at DATETIME(3) NOT NULL,
  total_price INT UNSIGNED NOT NULL,
  status ENUM('confirmed','cancelled','completed') NOT NULL DEFAULT 'confirmed',
  approved_by CHAR(36) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT booking_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries(id),
  CONSTRAINT booking_location FOREIGN KEY (vehicle_id, city_id) REFERENCES vehicle_locations(vehicle_id, city_id),
  CONSTRAINT booking_admin FOREIGN KEY (approved_by) REFERENCES admins(user_id),
  INDEX booking_window (vehicle_id, status, pickup_at, return_at),
  CHECK (return_at > pickup_at)
);
CREATE TABLE IF NOT EXISTS contact_messages (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reference CHAR(36) NOT NULL UNIQUE,
  payload_hash CHAR(64) NOT NULL,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL,
  phone VARCHAR(24) NOT NULL,
  subject VARCHAR(150) NOT NULL,
  message VARCHAR(2000) NOT NULL,
  status ENUM('new','reviewed','closed') NOT NULL DEFAULT 'new',
  admin_email_status ENUM('unconfigured','pending','accepted','failed') NOT NULL DEFAULT 'unconfigured',
  customer_email_status ENUM('unconfigured','pending','accepted','failed') NOT NULL DEFAULT 'unconfigured',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX contact_queue (status, created_at, id)
);
CREATE TABLE IF NOT EXISTS contact_mail_jobs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  message_id INT UNSIGNED NOT NULL,
  audience ENUM('customer','team') NOT NULL,
  state ENUM('pending','accepted','failed') NOT NULL DEFAULT 'pending',
  attempts SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  next_attempt_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  lease_until DATETIME(3),
  lease_token CHAR(36),
  CONSTRAINT contact_mail_message FOREIGN KEY (message_id) REFERENCES contact_messages(id) ON DELETE CASCADE,
  UNIQUE (message_id, audience),
  INDEX contact_mail_ready (state, next_attempt_at, id)
);
CREATE TABLE IF NOT EXISTS services (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(96) NOT NULL UNIQUE,
  title VARCHAR(120) NOT NULL,
  description VARCHAR(850) NOT NULL,
  category_id VARCHAR(30),
  image VARCHAR(450),
  active BOOLEAN NOT NULL DEFAULT FALSE,
  position SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT service_category FOREIGN KEY (category_id) REFERENCES vehicle_categories(id) ON DELETE SET NULL,
  INDEX service_display (active, position, id)
);
CREATE TABLE IF NOT EXISTS slider_images (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  placement ENUM('home','about') NOT NULL,
  position SMALLINT UNSIGNED NOT NULL,
  path VARCHAR(450) NOT NULL,
  alt VARCHAR(180) NOT NULL,
  title VARCHAR(120) NOT NULL,
  description VARCHAR(750) NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE (placement, position)
);
CREATE TABLE IF NOT EXISTS faqs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  question VARCHAR(200) NOT NULL UNIQUE,
  answer VARCHAR(1500) NOT NULL,
  position SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
);
CREATE TABLE IF NOT EXISTS website_settings (
  name VARCHAR(70) PRIMARY KEY,
  value TEXT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  mfa_verified BOOLEAN NOT NULL DEFAULT TRUE,
  mfa_pending VARCHAR(180),
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT session_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX session_expiry (expires_at)
);
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  token_hash CHAR(64) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX reset_expiry (expires_at)
);
CREATE TABLE IF NOT EXISTS verification_tokens (
  token_hash CHAR(64) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT verify_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX verification_expiry (expires_at)
);
CREATE TABLE IF NOT EXISTS captcha_challenges (
  id CHAR(36) PRIMARY KEY,
  answer TINYINT UNSIGNED NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  INDEX captcha_expiry (expires_at)
);
CREATE TABLE IF NOT EXISTS rate_windows (
  subject CHAR(64) NOT NULL,
  bucket BIGINT NOT NULL,
  attempts INT UNSIGNED NOT NULL DEFAULT 1,
  expires_at DATETIME(3) NOT NULL,
  PRIMARY KEY (subject, bucket),
  INDEX rate_expiry (expires_at)
);
CREATE TABLE IF NOT EXISTS daily_activity (
  activity_date DATE NOT NULL,
  kind ENUM('visit','customer_signin','customer_signup','assistant','provider_answer','contact_reveal') NOT NULL,
  actor CHAR(64) NOT NULL,
  PRIMARY KEY (activity_date, kind, actor)
);
CREATE TABLE IF NOT EXISTS assistance_messages (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  thread_id CHAR(36) NOT NULL,
  question VARCHAR(600) NOT NULL,
  answer VARCHAR(2100) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT assistance_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX assistance_history (created_at, id),
  INDEX assistance_thread (user_id, thread_id, id)
);

CREATE TABLE IF NOT EXISTS enquiry_messages (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  enquiry_id INT UNSIGNED NOT NULL,
  sender_id CHAR(36) NOT NULL,
  sender_role ENUM('customer','operator') NOT NULL,
  message VARCHAR(1500) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT message_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries(id),
  CONSTRAINT message_sender FOREIGN KEY (sender_id) REFERENCES users(id),
  INDEX messages_thread (enquiry_id,id)
);
