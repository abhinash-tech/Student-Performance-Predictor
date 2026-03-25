# AI-Based Student Performance Predictor
## Complete Project Documentation

---

## 1. Project Overview

**Name:** AI-Based Student Performance Predictor  
**Version:** 1.0.0  
**Purpose:** An academic early-warning system for engineering institutions that uses a weighted AI scoring algorithm to classify students as **Low Risk**, **Medium Risk**, or **High Risk** based on their academic metrics. The system enables faculty to intervene early, students to track their own progress, and administrators to monitor institution-wide trends.

**Architecture:** Full-stack web application
- **Frontend:** Vanilla HTML5 + CSS3 + JavaScript (no framework)
- **Backend:** Node.js + Express.js REST API
- **Database:** MySQL (utf8mb4)
- **Authentication:** JWT (JSON Web Tokens) via `jsonwebtoken`
- **Password Security:** bcryptjs (10 salt rounds)

---

## 2. Project Directory Structure

```
c:\student-performance-predictor\
│
├── index.html                  ← Landing page
├── student-login.html          ← Student sign-in
├── faculty-login.html          ← Faculty sign-in
├── admin-login.html            ← Admin sign-in
├── register.html               ← Student + Faculty registration
├── student-dashboard.html      ← Student personal dashboard
├── faculty-dashboard.html      ← Faculty class management
├── admin-dashboard.html        ← Admin control panel
│
├── css/
│   ├── style.css               ← Global styles + dark/light theme vars
│   ├── landing.css             ← Landing page + auth pages + theme toggle
│   ├── dashboard.css           ← Dashboard-specific components
│   └── chatbot.css             ← Floating AI chatbot widget styles
│
├── js/
│   ├── api.js                  ← Frontend HTTP client + auth helpers
│   ├── auth.js                 ← Client-side registration logic
│   ├── script.js               ← Theme toggle + shared utilities
│   ├── chatbot.js              ← Floating chatbot widget
│   └── faculty-analytics.js   ← Chart.js analytics rendering
│
├── database/
│   ├── schema.sql              ← Full MySQL schema + seed data
│   └── seed.js                 ← Node.js seeder (alternative)
│
└── server/
    ├── server.js               ← Express app entry point
    ├── package.json            ← Dependencies
    ├── .env                    ← Local secrets (gitignored)
    ├── .env.example            ← Env template
    ├── student_data.json       ← Sample student data (dev reference)
    │
    ├── config/
    │   └── db.js               ← MySQL2 connection pool
    │
    ├── middleware/
    │   └── auth.js             ← JWT verifyToken + requireRole RBAC
    │
    ├── routes/
    │   ├── auth.routes.js      ← POST /register, POST /login, GET /me
    │   ├── student.routes.js   ← GET /dashboard, POST /predict
    │   ├── faculty.routes.js   ← Student data management (11 endpoints)
    │   ├── admin.routes.js     ← System management (9 endpoints)
    │   └── chat.routes.js      ← POST / (chatbot)
    │
    ├── controllers/
    │   ├── auth.controller.js
    │   ├── student.controller.js
    │   ├── faculty.controller.js
    │   ├── admin.controller.js
    │   └── chat.controller.js
    │
    └── utils/
        └── predictor.js        ← AI scoring + risk classification engine
```

---

## 3. Technology Stack

| Layer | Technology | Version |
|---|---|---|
| Runtime | Node.js | ≥ 18.0.0 |
| Web Framework | Express.js | ^4.18.3 |
| Database | MySQL | 8.x |
| DB Driver | mysql2/promise | ^3.9.2 |
| Password Hashing | bcryptjs | ^2.4.3 |
| Authentication | jsonwebtoken | ^9.0.2 |
| Environment Vars | dotenv | ^16.4.5 |
| CORS | cors | ^2.8.5 |
| Dev Server | nodemon | ^3.1.0 |
| Charts (Frontend) | Chart.js | CDN |
| Fonts (Frontend) | Google Fonts (Inter, Poppins) | CDN |

---

## 4. Environment Configuration

File: [server/.env](file:///c:/student-performance-predictor/server/.env) (copy from [.env.example](file:///c:/student-performance-predictor/server/.env.example))

```
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=aipredictor_db

JWT_SECRET=aipredictor_super_secret_jwt_key_2024
JWT_EXPIRES_IN=7d

PORT=5000
NODE_ENV=development
FRONTEND_ORIGIN=*
```

**JWT tokens expire in 7 days.** On 401 errors from protected routes, the frontend clears the token and redirects to the landing page.

---

## 5. Database Schema

Database: `aipredictor_db` (MySQL, utf8mb4)

### 5.1 Tables Overview

| Table | Primary Key | Purpose |
|---|---|---|
| `users` | [id](file:///c:/student-performance-predictor/js/script.js#157-194) (INT AUTO_INCREMENT) | Authentication records for all roles |
| `departments` | [id](file:///c:/student-performance-predictor/js/script.js#157-194) (INT AUTO_INCREMENT) | Academic departments |
| `students` | `roll_number` (VARCHAR 30) | Student profiles |
| `faculty` | [id](file:///c:/student-performance-predictor/js/script.js#157-194) (INT AUTO_INCREMENT) | Faculty profiles |
| `subjects` | [id](file:///c:/student-performance-predictor/js/script.js#157-194) (INT AUTO_INCREMENT) | Courses/subjects per department & semester |
| `attendance` | [id](file:///c:/student-performance-predictor/js/script.js#157-194) (composite UNIQUE on roll+subject) | Per-subject attendance records |
| `marks` | [id](file:///c:/student-performance-predictor/js/script.js#157-194) (composite UNIQUE on roll+subject) | Internal & external marks |
| `behavior_records` | [id](file:///c:/student-performance-predictor/js/script.js#157-194) (UNIQUE on roll_number) | Participation, engagement, discipline scores |
| `predictions` | [id](file:///c:/student-performance-predictor/js/script.js#157-194) | AI risk classifications (historical, all runs stored) |
| `suggestions` | [id](file:///c:/student-performance-predictor/js/script.js#157-194) | AI-generated improvement suggestions per student |

### 5.2 Detailed Schema

**`users`**
```sql
id            INT AUTO_INCREMENT PRIMARY KEY
email         VARCHAR(120) UNIQUE
username      VARCHAR(80) UNIQUE NOT NULL
password_hash VARCHAR(255) NOT NULL
role          ENUM('student','faculty','admin') DEFAULT 'student'
is_active     TINYINT(1) DEFAULT 1
created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
updated_at    DATETIME ON UPDATE CURRENT_TIMESTAMP
```

**`departments`**
```sql
id   INT AUTO_INCREMENT PRIMARY KEY
name VARCHAR(120) NOT NULL
code VARCHAR(20) UNIQUE NOT NULL
```

**`students`**
```sql
roll_number VARCHAR(30) PRIMARY KEY   ← login username also
user_id     INT UNIQUE (→ users.id CASCADE)
name        VARCHAR(120) NOT NULL
dept_id     INT (→ departments.id RESTRICT)
semester    TINYINT DEFAULT 1
section     VARCHAR(10)
cgpa        DECIMAL(4,2)
status      ENUM('Normal','Having Backlog','Student Detained') DEFAULT 'Normal'
phone       VARCHAR(20)
created_at  DATETIME
```

**`faculty`**
```sql
id           INT AUTO_INCREMENT PRIMARY KEY
user_id      INT UNIQUE (→ users.id CASCADE)
faculty_code VARCHAR(30) UNIQUE NOT NULL
name         VARCHAR(120) NOT NULL
dept_id      INT (→ departments.id RESTRICT)
designation  VARCHAR(80)
created_at   DATETIME
```

**`subjects`**
```sql
id         INT AUTO_INCREMENT PRIMARY KEY
code       VARCHAR(20) UNIQUE NOT NULL
name       VARCHAR(120) NOT NULL
type       ENUM('Theory','Lab','Other') DEFAULT 'Theory'
dept_id    INT (→ departments.id RESTRICT)
semester   TINYINT NOT NULL
faculty_id INT (→ faculty.id SET NULL)
credits    TINYINT DEFAULT 3
```

**`attendance`** (auto-computed `percentage`)
```sql
id               INT AUTO_INCREMENT PRIMARY KEY
student_roll     VARCHAR(30) (→ students CASCADE)
subject_id       INT (→ subjects CASCADE)
classes_held     INT DEFAULT 0
classes_attended INT DEFAULT 0
percentage       DECIMAL(5,2) GENERATED ALWAYS AS (classes_attended*100/classes_held) STORED
updated_at       DATETIME ON UPDATE CURRENT_TIMESTAMP
UNIQUE KEY (student_roll, subject_id)
```

**`marks`**
```sql
id             INT AUTO_INCREMENT PRIMARY KEY
student_roll   VARCHAR(30) (→ students CASCADE)
subject_id     INT (→ subjects CASCADE)
mid1           DECIMAL(5,2)   ← Out of 20
mid2           DECIMAL(5,2)   ← Out of 20
assignment     DECIMAL(5,2)   ← Out of 10
external_marks DECIMAL(5,2)
updated_at     DATETIME ON UPDATE CURRENT_TIMESTAMP
UNIQUE KEY (student_roll, subject_id)
```

**`behavior_records`**
```sql
id            INT AUTO_INCREMENT PRIMARY KEY
student_roll  VARCHAR(30) UNIQUE (→ students CASCADE)
participation TINYINT DEFAULT 5   (1–10 scale)
engagement    TINYINT DEFAULT 5   (1–10 scale)
discipline    TINYINT DEFAULT 5   (1–10 scale)
updated_at    DATETIME ON UPDATE CURRENT_TIMESTAMP
```

**`predictions`**
```sql
id           INT AUTO_INCREMENT PRIMARY KEY
student_roll VARCHAR(30) (→ students CASCADE)
risk_level   ENUM('High Risk','Medium Risk','Low Risk')
score        DECIMAL(5,2)
confidence   DECIMAL(5,2)
mid1_avg     DECIMAL(5,2)
mid2_avg     DECIMAL(5,2)
asgn_avg     DECIMAL(5,2)
att_pct      DECIMAL(5,2)
lab_pct      DECIMAL(5,2)
created_at   DATETIME
```
> Every prediction run is appended. The latest record per student is used system-wide.

**`suggestions`**
```sql
id           INT AUTO_INCREMENT PRIMARY KEY
student_roll VARCHAR(30) (→ students CASCADE)
type         VARCHAR(40)   (attendance|marks|assignments|lab|excellence)
message      TEXT
priority     ENUM('high','medium','low') DEFAULT 'medium'
is_active    TINYINT(1) DEFAULT 1
created_at   DATETIME
```

---

## 6. Seeded Data (schema.sql)

### Departments
| Code | Name |
|---|---|
| CSE | Computer Science & Engineering |
| IT | Information Technology |

### Demo Credentials

| Role | Email / Username | Password |
|---|---|---|
| Admin | `admin@college.edu` / `admin` | `Admin@123` |
| Faculty | `faculty@college.edu` / `faculty1` | `Faculty@123` |
| Student | Login by roll number (e.g. `Q01`) | Set during registration or seed |

### Subjects (II B.Tech – Sem 4, CSE)

| Code | Name | Type | Credits |
|---|---|---|---|
| COSM | Computer Oriented Statistical Methods | Theory | 3 |
| FCA | Fundamentals of Computer Algorithms | Theory | 3 |
| DBMS | Database Management Systems | Theory | 3 |
| PYTHON | Programming in Python | Theory | 3 |
| WT | Web Technologies | Theory | 3 |
| ARCS | Advanced Reading Comprehension Skills | Other | 2 |
| QALR-II | Quantitative Aptitude and Logical Reasoning-II | Other | 2 |
| DBMS-L | DBMS Lab | Lab | 1 |
| PY-L | Python Lab | Lab | 1 |
| WT-L | Web Technologies Lab | Lab | 1 |
| IP-II | Integrated Project-II | Lab | 2 |
| TT | Technical Training | Other | 1 |

---

## 7. AI Prediction Engine ([server/utils/predictor.js](file:///c:/student-performance-predictor/server/utils/predictor.js))

### Scoring Formula

```
score = (mid_avg  × 0.35)
      + (att_pct  × 0.25)
      + (asgn_avg × 0.20)
      + (lab_pct  × 0.20)
```

| Metric | Weight | Source |
|---|---|---|
| Mid-term exam average (MID1 + MID2 normalized to %) | 35% | `marks` table, Theory subjects only |
| Overall attendance percentage | 25% | `attendance` table, AVG across all subjects |
| Assignment score average (normalized to %) | 20% | `marks` table |
| Lab performance score average | 20% | `marks` table, Lab type subjects |

### Risk Classification

| Score | Risk Level |
|---|---|
| ≥ 70 | 🟢 Low Risk |
| 50 – 69 | 🟡 Medium Risk |
| < 50 | 🔴 High Risk |

### Confidence Calculation
```
confidence = min(98, max(60, 75 + ((score - 50) / 50) × 23))
```
Range: 60% – 98%. Higher score → higher confidence.

### Auto-triggered Suggestions ([buildSuggestions](file:///c:/student-performance-predictor/server/utils/predictor.js#130-178))

| Threshold | Type | Priority |
|---|---|---|
| `att_pct < 75` | attendance | medium (high if < 60%) |
| `mid_avg < 60` | marks | medium (high if < 45%) |
| `asgn_avg < 80` | assignments | medium (high if < 60%) |
| `lab_pct < 70` | lab | medium |
| `risk_level === 'Low Risk'` | excellence | low |

**Prediction is automatically re-triggered every time faculty saves marks, attendance, or behavior data.**

---

## 8. Backend API Reference

Base URL: `http://localhost:5000/api`

### 8.1 Auth Routes (`/api/auth`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | None | Register student or faculty |
| POST | `/auth/login` | None | Login any role, returns JWT |
| GET | `/auth/me` | JWT | Returns current user from token |

**Login logic:**
- Admin → matches by `username`
- Student → matches by `username` (= roll number)
- Faculty → matches by `email`
- Validates role match, bcrypt compare, returns 7-day JWT

**Registration validation:**
- Only `student` or `faculty` roles allowed
- Only institutional emails (Gmail, Yahoo, Outlook etc. blocked)
- Password min 8 characters
- Duplicate email → 409 Conflict

**JWT payload:**
```json
{
  "userId": 1,
  "profileId": "Q01",
  "role": "student",
  "email": "student@college.edu",
  "name": "John Doe",
  "rollNumber": "Q01",
  "dept": "Computer Science & Engineering",
  "semester": 4
}
```

---

### 8.2 Student Routes (`/api/student`) — JWT + role:student required

| Method | Endpoint | Description |
|---|---|---|
| GET | `/student/dashboard` | All dashboard data for logged-in student |
| POST | `/student/predict` | Self-trigger AI prediction |

**Dashboard response includes:**
- Student profile (name, roll, dept, semester)
- Stats: avg attendance %, avg marks, assignment %, lab score
- Latest prediction (risk_level, score, confidence)
- Subject-wise breakdown (all 12 subjects, marks + attendance + status)
- AI improvement suggestions (ordered: high → medium → low)

**Subject status thresholds:**

| Total Score | Status |
|---|---|
| ≥ 80 | Excellent |
| 60–79 | Good |
| 40–59 | Average |
| 1–39 | At Risk |
| 0 | N/A |

---

### 8.3 Faculty Routes (`/api/faculty`) — JWT + role:faculty required

| Method | Endpoint | Description |
|---|---|---|
| GET | `/faculty/students` | Class student list with risk levels |
| GET | `/faculty/student/:studentId` | Full student profile + all metrics |
| PUT | `/faculty/student/:studentId` | Update student name + roll number |
| POST | `/faculty/marks` | Save/update marks (upsert), triggers prediction |
| POST | `/faculty/attendance` | Save/update attendance, triggers prediction |
| POST | `/faculty/behavior` | Save behavior scores, triggers prediction |
| POST | `/faculty/assignments` | Deprecated stub (no-op) |
| POST | `/faculty/lab` | Deprecated stub (no-op) |
| GET | `/faculty/analytics` | Full analytics: charts, trends, heatmap |
| GET | `/faculty/early-warnings` | Rule-based alert system |
| POST | `/faculty/predict/:studentId` | Manually trigger prediction for a student |

**Student list query params:** `?risk=High Risk`, `?search=Q01`, `?semester=4`

**Faculty data is always scoped to the faculty's department** (automatically resolved from their `dept_id`).

**Identity update (`PUT /faculty/student/:id`) details:**
- Validates roll number format: `Q01–Q66` or `LEQ01–LEQ04`
- Checks uniqueness of new roll number
- Manual cascade: Updates `marks`, `attendance`, `behavior_records`, `predictions`, `suggestions`, `students`, and `users.username` in a single transaction with `FOREIGN_KEY_CHECKS = 0`

**Early Warning Rules:**

| Rule | Priority | Recommendation |
|---|---|---|
| `status = 'Student Detained'` | High | Contact admin immediately |
| `att_pct < 50` OR `avg_marks < 40` OR `failing_subjects ≥ 2` | High | Urgent academic counseling, notify parents |
| `att_pct < 75` OR `avg_marks < 50` OR `risk_level = 'High Risk'` | Medium | Attend next 5 classes, remedial materials |
| `asgn_rate < 60` OR `risk_level = 'Medium Risk'` | Low | Extra practice, assign missing work |

**Analytics response includes:**
1. Risk distribution (pie chart data)
2. Subject averages (bar chart data)
3. Attendance stats (class avg, below-75 count, above-85 count)
4. MID-1 vs MID-2 trends (line chart data)
5. Top 5 performers (table)
6. Low attendance alerts (< 75%) table
7. Risk heatmap matrix (student × subject)

---

### 8.4 Admin Routes (`/api/admin`) — JWT + role:admin required

| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/users` | All users (with search, role, dept filters) |
| POST | `/admin/users` | Create any user (student/faculty/admin) |
| PUT | `/admin/users/:id` | Update active status, password, or name |
| DELETE | `/admin/users/:id` | Soft delete (sets `is_active = 0`) |
| GET | `/admin/departments` | List all departments with counts |
| POST | `/admin/departments` | Create a new department |
| GET | `/admin/subjects` | All subjects with dept & faculty info |
| POST | `/admin/subjects` | Create a new subject |
| GET | `/admin/analytics` | System-wide analytics overview |

**Admin analytics includes:**
- Total students, faculty, departments, predictions
- Risk distribution (latest prediction per student)
- Per-department summary (students, faculty, avg attendance, avg score)
- 6-month prediction trend by risk level and month

> Note: Admin soft-deletes users (sets `is_active = 0`). They are never permanently removed.

---

### 8.5 Chat Routes (`/api/chat`) — JWT required (all roles)

| Method | Endpoint | Description |
|---|---|---|
| POST | `/chat` | Submit a message to the AI chatbot |

**Request body:** `{ "message": "string" }`  
**Response:** `{ "ok": true, "reply": "string" }`

---

## 9. AI Chatbot System ([server/controllers/chat.controller.js](file:///c:/student-performance-predictor/server/controllers/chat.controller.js))

The chatbot is a **rule-based NLU (Natural Language Understanding) engine** that parses keywords and dispatches SQL database queries to generate contextual responses.

### Intelligent Intents (Role-Aware)

**Auto-Insights** (triggered on chat open, message = `"AUTO_INSIGHTS"`):
- **Student:** Checks attendance vs 75%, pending assignments, top 2 weak subjects, strongest subject
- **Faculty:** High-risk count, lowest-performing subject, class attendance average
- **Admin:** High-risk student count, top department by score, prediction accuracy

**Student intents:**

| Keyword Pattern | Response |
|---|---|
| `"attendance"` | Live attendance % from DB |
| `"risk" / "prediction" / "why am i"` | Explains risk level with specific reasons (attendance low, marks below passing, failing subjects, assignment completion) |
| `"trend" / "improve" / "mid-2"` | Compares MID-1 vs MID-2 averages, shows improvement/drop |
| `"weak" / "lowest" / "subject needs improvement"` | Identifies weakest subject by total marks |

**Faculty intents:**

| Keyword Pattern | Response |
|---|---|
| `"who" / "high risk"` | Top 5 High Risk students with names and roll numbers |
| `"attendance" + "below" / "75"` | Students below 75% attendance |
| `"lowest" + "subject" / "class average"` | Lowest class-average subject |

**Admin intents:**

| Keyword Pattern | Response |
|---|---|
| `"how many" + "high risk"` | System-wide High Risk count |
| `"department performance" / "stats"` | All departments with student counts |

**Global intents (all roles):**

| Keyword Pattern | Response |
|---|---|
| `"how is prediction calculated"` | Full explanation of the algorithm |
| `"hello" / "hi" / "help"` | Greeting with capabilities |

**UI features** ([js/chatbot.js](file:///c:/student-performance-predictor/js/chatbot.js)):
- Injected dynamically into every authenticated page
- Only initializes if an API session exists
- Auto-sends proactive insights on first open
- Shows role-specific quick prompt buttons
- Markdown bold text rendering (`**text**`)
- Animated typing indicator (3-dot bounce)
- Auto-resizing textarea
- Enter to send, Shift+Enter for new line

---

## 10. Frontend Architecture

### 10.1 Pages

| File | Role | Auth Required |
|---|---|---|
| [index.html](file:///c:/student-performance-predictor/index.html) | Landing page public marketing | None |
| [student-login.html](file:///c:/student-performance-predictor/student-login.html) | Student sign-in form | None |
| [faculty-login.html](file:///c:/student-performance-predictor/faculty-login.html) | Faculty sign-in form | None |
| [admin-login.html](file:///c:/student-performance-predictor/admin-login.html) | Admin sign-in form (+ demo credentials shown) | None |
| [register.html](file:///c:/student-performance-predictor/register.html) | Registration (student + faculty tabs) | None |
| [student-dashboard.html](file:///c:/student-performance-predictor/student-dashboard.html) | Student's personal academic page | student JWT |
| [faculty-dashboard.html](file:///c:/student-performance-predictor/faculty-dashboard.html) | Class management + analytics + warnings | faculty JWT |
| [admin-dashboard.html](file:///c:/student-performance-predictor/admin-dashboard.html) | System-wide management | admin JWT |

### 10.2 Frontend JavaScript Modules

**[js/api.js](file:///c:/student-performance-predictor/js/api.js) — Global `API` object**

All pages communicate with the backend through this module. Stored as `window.API`.

```javascript
API.get(path)          // → fetch GET with Auth header
API.post(path, body)   // → fetch POST with JSON body + Auth header
API.put(path, body)    // → fetch PUT
API.delete(path)       // → fetch DELETE

API.login(credentials) // POST /auth/login + saves token + session
API.register(payload)  // POST /auth/register
API.logout()           // Clears token, redirects to landing
API.requireAuth(role)  // Route guard — redirects if wrong role / no token
API.getSession()       // Returns parsed user from localStorage
API.isLoggedIn()       // Boolean check

API.toast(msg, type)        // Shows animated toast notification
API.showErrors(errors)      // Highlights form fields with errors
API.setLoading(btn, bool)   // Shows spinner on button
API.populateUserInfo()      // Populates sidebar name, avatar initials, dept
```

- **JWT stored** in `localStorage` under key `ap_token`
- **Session stored** in `localStorage` under key `ap_user`
- **Auto-redirect on 401** (except auth endpoints) — clears token and goes to [index.html](file:///c:/student-performance-predictor/index.html)
- **Works both on `file://` and `http://localhost:5000`** — base URL is detected from `location.protocol`

**[js/script.js](file:///c:/student-performance-predictor/js/script.js) — Shared utilities**

- `initTheme()` — reads `localStorage('theme')`, applies `data-theme` attribute to `<html>`, defaults to `light`
- `window.toggleTheme()` — switches theme, saves to `localStorage`, updates all `.theme-toggle-btn` icons via `querySelectorAll`, dispatches `themeChanged` event
- [updateChartDefaults(theme)](file:///c:/student-performance-predictor/js/script.js#272-282) — updates `Chart.defaults.color` and grid colors for dark/light mode
- Other dashboard utilities (sidebar toggle, tab switching, chart initialization helpers)

**[js/chatbot.js](file:///c:/student-performance-predictor/js/chatbot.js) — Floating AI Widget**
- Injects itself into the DOM dynamically
- Only activates if `API.getSession()` returns a valid user
- Manages chat state, sends messages to `POST /api/chat`
- Renders formatted markdown in bot replies

**[js/auth.js](file:///c:/student-performance-predictor/js/auth.js) — Registration logic**
- Handles student and faculty registration form submission
- Dual-tab form (student / faculty)
- Password strength indicator
- Field-level error display

**[js/faculty-analytics.js](file:///c:/student-performance-predictor/js/faculty-analytics.js) — Chart.js rendering**

Renders 7 analytics visualizations:
1. **Risk Pie Chart** — High/Medium/Low risk student counts
2. **Subject Bar Chart** — Average marks per subject
3. **Attendance Doughnut** — Below 75% / 75–85% / Above 85%
4. **MID Trend Line** — MID-1 vs MID-2 class average
5. **Weak Subject Alert Banner** — Lowest-scoring subject highlighted
6. **Top Performers Table** — Top 5 students by average score
7. **Low Attendance Table** — All students below 75%
8. **Risk Heatmap** — Student × Subject matrix with color-coded risk (green/yellow/red cells)

Charts listen to the `themeChanged` event and call `chart.update()` to re-render with correct colors.

### 10.3 CSS Architecture

| File | Purpose |
|---|---|
| [style.css](file:///c:/student-performance-predictor/css/style.css) | Global CSS variables, reset, typography, buttons, forms, cards, auth pages, dark theme |
| [landing.css](file:///c:/student-performance-predictor/css/landing.css) | Landing page sections (hero, features, how-it-works, roles, stats, footer), dark mode for all auth pages |
| [dashboard.css](file:///c:/student-performance-predictor/css/dashboard.css) | Dashboard sidebar, header, stat cards, tables, prediction boxes, risk pills, profile dropdown |
| [chatbot.css](file:///c:/student-performance-predictor/css/chatbot.css) | Chatbot floater button, chat window, messages, typing indicator, prompt buttons, input area |

### 10.4 Theme System

The application supports **Light Mode** (default) and **Dark Mode** via a CSS variable approach with `data-theme="dark"` applied to `<html>`.

**CSS variable sets:**
- `:root` — light mode values
- `[data-theme="dark"]` — dark mode overrides

**Key dark theme colors:**

| Variable | Light | Dark |
|---|---|---|
| `--bg` | `#f8fafc` | `#0d1117` |
| `--bg-card` | `#ffffff` | `#161b22` |
| `--bg-secondary` | `#f1f5f9` | `#21262d` |
| `--bg-input` | `var(--bg)` | `#21262d` |
| `--border` | `#e2e8f0` | `#30363d` |
| `--text` | `#0f172a` | `#e6edf3` |
| `--text-muted` | `#64748b` | `#8b949e` |
| `--text-light` | `#94a3b8` | `#6e7681` |

**Flash-free persistence:** Every HTML page has an inline `<script>` in `<head>` that reads `localStorage` theme preference **before CSS paints**, preventing FOUC (Flash of Unstyled Content):
```javascript
!function(){var t=localStorage.getItem('theme')||'light';
document.documentElement.setAttribute('data-theme',t);}();
```

**Theme toggle buttons** exist on:
- Landing page ([index.html](file:///c:/student-performance-predictor/index.html)) — top-right of navbar
- All 3 login pages — top-right of auth-nav
- Register page — top-right of auth-nav

---

## 11. Authentication & Security

### JWT Flow
1. User submits credentials
2. Backend validates via bcrypt, queries user + profile
3. Signs JWT with `JWT_SECRET` (7-day expiry)
4. Frontend saves token in `localStorage`
5. Every subsequent API request includes `Authorization: Bearer <token>`
6. [verifyToken](file:///c:/student-performance-predictor/server/middleware/auth.js#10-34) middleware decodes token and attaches to `req.user`
7. [requireRole()](file:///c:/student-performance-predictor/server/middleware/auth.js#35-53) middleware blocks wrong-role access with 403

### RBAC (Role-Based Access Control)
```
verifyToken → requireRole('student')  → student endpoints
verifyToken → requireRole('faculty')  → faculty endpoints
verifyToken → requireRole('admin')    → admin endpoints
verifyToken                           → chat endpoint (all logged-in roles)
```

### Password Security
- bcryptjs with 10 salt rounds
- Only institutional emails accepted at registration
- Admin [deleteUser](file:///c:/student-performance-predictor/server/controllers/admin.controller.js#105-117) is a **soft delete** (`is_active = 0`), never hard-delete

### Identity Guard ([_rejectIdentityFields](file:///c:/student-performance-predictor/server/controllers/faculty.controller.js#10-28))
Faculty's [saveMarks](file:///c:/student-performance-predictor/server/controllers/faculty.controller.js#125-144), [saveAttendance](file:///c:/student-performance-predictor/server/controllers/faculty.controller.js#145-163), and [saveBehavior](file:///c:/student-performance-predictor/server/controllers/faculty.controller.js#164-183) endpoints reject any request body containing `username` or `email` fields, preventing accidental identity overwrite.

---

## 12. Feature Matrix by Role

### Student
- ✅ View personal dashboard (marks, attendance, assignments, lab)
- ✅ View subject-wise breakdown (12 subjects, all assessment types)
- ✅ View AI risk classification (Low/Medium/High Risk)
- ✅ View AI improvement suggestions ordered by priority
- ✅ Self-trigger AI prediction
- ✅ Ask AI chatbot about personal metrics
- ✅ Switch between Light and Dark mode

### Faculty
- ✅ View all students in department, sorted by risk level
- ✅ Search and filter by name, roll number, risk level, semester
- ✅ View detailed student profile (all subjects, marks, attendance, behavior, prediction)
- ✅ Enter/update marks (MID-1, MID-2, Assignment, External) per subject
- ✅ Enter/update attendance (classes held vs attended) per subject
- ✅ Enter/update behavior scores (participation, engagement, discipline 1–10)
- ✅ Edit student name and roll number (validated format, cascaded transaction)
- ✅ Manually trigger AI prediction for any student
- ✅ View class analytics (charts, heatmap, tables)
- ✅ View early-warning alerts with recommendations

### Admin
- ✅ Manage all users (create, update status/password/name, soft-delete)
- ✅ Manage departments (create, view with student/faculty counts)
- ✅ Manage subjects (create, view with dept + faculty assignment)
- ✅ View system-wide analytics (totals, risk distribution, dept summary, trend)
- ✅ Ask AI chatbot about system-wide data

---

## 13. Server Setup & Running

### Prerequisites
- Node.js ≥ 18
- MySQL 8.x running locally
- `aipredictor_db` database created

### Setup Steps
```bash
# 1. Create database and tables
# Run database/schema.sql in MySQL

# 2. Install server dependencies
cd server
npm install

# 3. Configure environment
cp .env.example .env
# Edit .env with your MySQL credentials

# 4. Start development server
npm run dev    # Uses nodemon, auto-restarts on change

# OR start production server
npm start      # Uses node directly
```

### Accessing the Application
| URL | Description |
|---|---|
| `http://localhost:5000` | Landing page (served statically) |
| `http://localhost:5000/api` | API base |
| `http://localhost:5000/api/health` | Health check endpoint |
| `file:///path/to/index.html` | Also works — api.js auto-detects `file://` and points to `localhost:5000` |

---

## 14. Key Design Decisions & Notes

1. **No ORM:** Raw MySQL2 queries for full control. The DB config file ([config/db.js](file:///c:/student-performance-predictor/server/config/db.js)) is the single swap-point for any future ORM or cloud DB migration.

2. **Prediction is additive:** Every call to [runPrediction()](file:///c:/student-performance-predictor/server/utils/predictor.js#22-129) INSERTs a new row into `predictions`. The latest row per student is always used system-wide (via `ORDER BY created_at DESC LIMIT 1` or window functions).

3. **Auto-prediction on every save:** Every faculty data-entry endpoint (marks, attendance, behavior) triggers `predictor.runPrediction()` automatically. Students always see an up-to-date risk level.

4. **Suggestions are regenerated from scratch:** [runPrediction()](file:///c:/student-performance-predictor/server/utils/predictor.js#22-129) deletes all existing suggestions for the student before inserting new ones, so they always reflect the latest metrics.

5. **Roll number is the student PK:** The `students.roll_number` serves as both the database primary key and the JWT `profileId` for students. When a roll number changes, a manual 7-table cascade is performed in a transaction with `FOREIGN_KEY_CHECKS = 0`.

6. **Chatbot is NLU-to-SQL, not LLM-based:** It uses keyword pattern matching to select appropriate SQL queries. It is entirely self-contained and requires no external AI API. Role-specific queries ensure students only see their own data; faculty/admin see class/system data.

7. **Frontend API client never throws:** [api.js](file:///c:/student-performance-predictor/js/api.js) catches all network errors and returns `{ ok: false, error }` instead of throwing, ensuring [setLoading(false)](file:///c:/student-performance-predictor/js/api.js#168-186) cleanup always runs in calling code.

8. **Soft deletes only:** Admin [deleteUser](file:///c:/student-performance-predictor/server/controllers/admin.controller.js#105-117) sets `is_active = 0`. Data is retained for audit and historical prediction records.

9. **Attendance percentage is a computed column:** The `attendance.percentage` field is a MySQL `GENERATED ALWAYS AS` column, so it is always mathematically accurate and never manually set.

10. **Faculty analytics is dept-scoped:** All 7 analytics queries automatically filter by the faculty's `dept_id` resolved from their profile, so faculty never see data from other departments.
