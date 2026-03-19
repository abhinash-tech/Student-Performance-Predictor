-- ============================================================
--  AI Student Performance Predictor — MySQL Database Schema
--  Updated for Roll Number system and new Evaluation Schema
-- ============================================================

CREATE DATABASE IF NOT EXISTS aipredictor_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE aipredictor_db;

-- ── Tables ────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(120) UNIQUE,
  username      VARCHAR(80)  UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('student','faculty','admin') NOT NULL DEFAULT 'student',
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS departments (
  id   INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  code VARCHAR(20)  NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS students (
  roll_number VARCHAR(30) PRIMARY KEY,
  user_id     INT NOT NULL UNIQUE,
  name        VARCHAR(120) NOT NULL,
  dept_id     INT NOT NULL,
  semester    TINYINT NOT NULL DEFAULT 1,
  section     VARCHAR(10) DEFAULT NULL,
  cgpa        DECIMAL(4,2) DEFAULT NULL,
  status      ENUM('Normal', 'Having Backlog', 'Student Detained') NOT NULL DEFAULT 'Normal',
  phone       VARCHAR(20),
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)  REFERENCES users(id)       ON DELETE CASCADE,
  FOREIGN KEY (dept_id)  REFERENCES departments(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS faculty (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  user_id      INT NOT NULL UNIQUE,
  faculty_code VARCHAR(30) NOT NULL UNIQUE,
  name         VARCHAR(120) NOT NULL,
  dept_id      INT NOT NULL,
  designation  VARCHAR(80),
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)       ON DELETE CASCADE,
  FOREIGN KEY (dept_id) REFERENCES departments(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS subjects (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  code       VARCHAR(20) NOT NULL UNIQUE,
  name       VARCHAR(120) NOT NULL,
  type       ENUM('Theory','Lab','Other') NOT NULL DEFAULT 'Theory',
  dept_id    INT NOT NULL,
  semester   TINYINT NOT NULL,
  faculty_id INT,
  credits    TINYINT NOT NULL DEFAULT 3,
  FOREIGN KEY (dept_id)    REFERENCES departments(id) ON DELETE RESTRICT,
  FOREIGN KEY (faculty_id) REFERENCES faculty(id)     ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS attendance (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  student_roll     VARCHAR(30) NOT NULL,
  subject_id       INT NOT NULL,
  classes_held     INT NOT NULL DEFAULT 0,
  classes_attended INT NOT NULL DEFAULT 0,
  percentage       DECIMAL(5,2) GENERATED ALWAYS AS
                   (IF(classes_held=0, 0, ROUND(classes_attended*100.0/classes_held,2))) STORED,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_att (student_roll, subject_id),
  FOREIGN KEY (student_roll) REFERENCES students(roll_number) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id)  ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS marks (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  student_roll VARCHAR(30) NOT NULL,
  subject_id   INT NOT NULL,
  mid1         DECIMAL(5,2) DEFAULT NULL,
  mid2         DECIMAL(5,2) DEFAULT NULL,
  assignment   DECIMAL(5,2) DEFAULT NULL,
  external_marks DECIMAL(5,2) DEFAULT NULL,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_marks (student_roll, subject_id),
  FOREIGN KEY (student_roll) REFERENCES students(roll_number) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id)  ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS behavior_records (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  student_roll  VARCHAR(30) NOT NULL UNIQUE,
  participation TINYINT NOT NULL DEFAULT 5 CHECK (participation BETWEEN 1 AND 10),
  engagement    TINYINT NOT NULL DEFAULT 5 CHECK (engagement    BETWEEN 1 AND 10),
  discipline    TINYINT NOT NULL DEFAULT 5 CHECK (discipline    BETWEEN 1 AND 10),
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (student_roll) REFERENCES students(roll_number) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS predictions (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  student_roll VARCHAR(30) NOT NULL,
  risk_level   ENUM('High Risk','Medium Risk','Low Risk') NOT NULL,
  score        DECIMAL(5,2) NOT NULL,
  confidence   DECIMAL(5,2) NOT NULL DEFAULT 0,
  mid1_avg     DECIMAL(5,2),
  mid2_avg     DECIMAL(5,2),
  asgn_avg     DECIMAL(5,2),
  att_pct      DECIMAL(5,2),
  lab_pct      DECIMAL(5,2),
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_roll) REFERENCES students(roll_number) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS suggestions (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  student_roll VARCHAR(30) NOT NULL,
  type         VARCHAR(40) NOT NULL,
  message      TEXT NOT NULL,
  priority     ENUM('high','medium','low') NOT NULL DEFAULT 'medium',
  is_active    TINYINT(1) NOT NULL DEFAULT 1,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_roll) REFERENCES students(roll_number) ON DELETE CASCADE
);

-- ── Seed Data ──────────────────────────────────────────────────

-- Departments
INSERT IGNORE INTO departments (name, code) VALUES
  ('Computer Science & Engineering', 'CSE'),
  ('Information Technology', 'IT');

-- Admin user (password: Admin@123)
-- hash: $2a$10$NVxgs.a.2OwqDjgRpCgZsOlewn68GXf7vhA1jPrueV6hBsANsMRnK
INSERT IGNORE INTO users (email, username, password_hash, role) VALUES
  ('admin@college.edu', 'admin', '$2a$10$NVxgs.a.2OwqDjgRpCgZsOlewn68GXf7vhA1jPrueV6hBsANsMRnK', 'admin');

-- Faculty user (password: Faculty@123)
-- hash: $2a$10$nmUQ0bFUf1shLbhFGHVJYu2qOvKloBj8Nhnx0OxhWu7x3RmsV8oV2
INSERT IGNORE INTO users (email, username, password_hash, role) VALUES
  ('faculty@college.edu', 'faculty1', '$2a$10$nmUQ0bFUf1shLbhFGHVJYu2qOvKloBj8Nhnx0OxhWu7x3RmsV8oV2', 'faculty');

INSERT IGNORE INTO faculty (user_id, faculty_code, name, dept_id, designation)
SELECT u.id, 'FAC001', 'Dr. Smith', d.id, 'Professor'
FROM users u, departments d WHERE u.username='faculty1' AND d.code='CSE';

-- Subjects for II B.Tech - II Semester
INSERT IGNORE INTO subjects (code, name, type, dept_id, semester, faculty_id, credits)
SELECT 'COSM', 'Computer Oriented Statistical Methods', 'Theory', d.id, 4, f.id, 3
FROM departments d, faculty f WHERE d.code='CSE' AND f.faculty_code='FAC001';

INSERT IGNORE INTO subjects (code, name, type, dept_id, semester, faculty_id, credits)
SELECT 'FCA', 'Fundamentals of Computer Algorithms', 'Theory', d.id, 4, f.id, 3
FROM departments d, faculty f WHERE d.code='CSE' AND f.faculty_code='FAC001';

INSERT IGNORE INTO subjects (code, name, type, dept_id, semester, faculty_id, credits)
SELECT 'DBMS', 'Database Management Systems', 'Theory', d.id, 4, f.id, 3
FROM departments d, faculty f WHERE d.code='CSE' AND f.faculty_code='FAC001';

INSERT IGNORE INTO subjects (code, name, type, dept_id, semester, faculty_id, credits)
SELECT 'PYTHON', 'Programming in Python', 'Theory', d.id, 4, f.id, 3
FROM departments d, faculty f WHERE d.code='CSE' AND f.faculty_code='FAC001';

INSERT IGNORE INTO subjects (code, name, type, dept_id, semester, faculty_id, credits)
SELECT 'WT', 'Web Technologies', 'Theory', d.id, 4, f.id, 3
FROM departments d, faculty f WHERE d.code='CSE' AND f.faculty_code='FAC001';

INSERT IGNORE INTO subjects (code, name, type, dept_id, semester, faculty_id, credits)
SELECT 'ARCS', 'Advanced Reading Comprehension Skills', 'Other', d.id, 4, f.id, 2
FROM departments d, faculty f WHERE d.code='CSE' AND f.faculty_code='FAC001';

INSERT IGNORE INTO subjects (code, name, type, dept_id, semester, faculty_id, credits)
SELECT 'QALR-II', 'Quantitative Aptitude and Logical Reasoning-II', 'Other', d.id, 4, f.id, 2
FROM departments d, faculty f WHERE d.code='CSE' AND f.faculty_code='FAC001';

INSERT IGNORE INTO subjects (code, name, type, dept_id, semester, faculty_id, credits)
SELECT 'DBMS-L', 'DBMS Lab', 'Lab', d.id, 4, f.id, 1
FROM departments d, faculty f WHERE d.code='CSE' AND f.faculty_code='FAC001';

INSERT IGNORE INTO subjects (code, name, type, dept_id, semester, faculty_id, credits)
SELECT 'PY-L', 'Python Lab', 'Lab', d.id, 4, f.id, 1
FROM departments d, faculty f WHERE d.code='CSE' AND f.faculty_code='FAC001';

INSERT IGNORE INTO subjects (code, name, type, dept_id, semester, faculty_id, credits)
SELECT 'WT-L', 'Web Technologies Lab', 'Lab', d.id, 4, f.id, 1
FROM departments d, faculty f WHERE d.code='CSE' AND f.faculty_code='FAC001';

INSERT IGNORE INTO subjects (code, name, type, dept_id, semester, faculty_id, credits)
SELECT 'IP-II', 'Integrated Project-II', 'Lab', d.id, 4, f.id, 2
FROM departments d, faculty f WHERE d.code='CSE' AND f.faculty_code='FAC001';

INSERT IGNORE INTO subjects (code, name, type, dept_id, semester, faculty_id, credits)
SELECT 'TT', 'Technical Training', 'Other', d.id, 4, f.id, 1
FROM departments d, faculty f WHERE d.code='CSE' AND f.faculty_code='FAC001';
