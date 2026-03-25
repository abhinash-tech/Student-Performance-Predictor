# 🎓 AI-Based Student Performance Predictor

An intelligent web application that helps faculty monitor, predict, and improve student academic performance using AI-driven analytics.

---

## 📋 Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [Environment Variables](#environment-variables)
- [Database Setup](#database-setup)
- [Running the App](#running-the-app)
- [User Roles](#user-roles)

---

## ✨ Features

- **Multi-role authentication** — Student, Faculty, and Admin logins with JWT
- **AI performance predictions** — Risk level classification (Low / Medium / High)
- **Student dashboard** — Marks progression, attendance, subject performance charts
- **Faculty dashboard** — Manage students, edit academic data, view risk analytics
- **Admin panel** — User management and system oversight
- **Responsive UI** — Works on desktop and mobile

---

## 🛠 Tech Stack

| Layer      | Technology                          |
|------------|-------------------------------------|
| Frontend   | Vanilla HTML, CSS, JavaScript       |
| Backend    | Node.js, Express.js                 |
| Database   | MySQL                               |
| Auth       | JWT (jsonwebtoken) + bcryptjs       |
| AI/ML      | Rule-based prediction engine        |

---

## ✅ Prerequisites

Make sure the following are installed on your PC:

- [Node.js](https://nodejs.org/) **v18 or higher**
- [MySQL](https://dev.mysql.com/downloads/) **v8 or higher**
- Git

Verify your versions:
```bash
node -v
npm -v
mysql --version
```

---

## 🚀 Getting Started

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd student-performance-predictor
```

### 2. Install backend dependencies

```bash
cd server
npm install
```

### 3. Configure environment variables

```bash
# In the server/ directory, copy the example file
cp .env.example .env
```

Then open `server/.env` and fill in your MySQL credentials:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=aipredictor_db
JWT_SECRET=change_this_to_a_long_random_string
JWT_EXPIRES_IN=7d
PORT=5000
NODE_ENV=development
FRONTEND_ORIGIN=*
```

### 4. Set up the database

Log into MySQL and create the database:

```sql
CREATE DATABASE aipredictor_db;
```

Then seed the database with initial data:

```bash
# Inside the server/ directory
node seed.js
```

### 5. Start the backend server

```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

The API will be running at **http://localhost:5000**

### 6. Open the frontend

Open `index.html` directly in your browser, **or** serve it with a simple HTTP server:

```bash
# From the project root (requires Node.js)
npx serve .
```

Then visit **http://localhost:3000** (or whichever port `serve` assigns).

---

## 📁 Project Structure

```
student-performance-predictor/
├── index.html                  # Landing / home page
├── admin-login.html            # Admin login
├── admin-dashboard.html        # Admin dashboard
├── faculty-login.html          # Faculty login
├── faculty-dashboard.html      # Faculty dashboard
├── student-login.html          # Student login
├── student-dashboard.html      # Student dashboard
├── register.html               # Registration page
├── css/                        # Stylesheets
├── js/                         # Frontend JavaScript
├── database/                   # SQL schema files
└── server/                     # Express.js backend
    ├── server.js               # Entry point
    ├── seed.js                 # Database seeder
    ├── .env.example            # Environment variable template
    ├── config/                 # DB connection config
    ├── controllers/            # Route controllers
    ├── middleware/             # Auth middleware
    ├── routes/                 # API routes
    └── utils/                  # Helper utilities
```

---

## 🔐 Environment Variables

| Variable          | Description                              | Default          |
|-------------------|------------------------------------------|------------------|
| `DB_HOST`         | MySQL host                               | `localhost`      |
| `DB_PORT`         | MySQL port                               | `3306`           |
| `DB_USER`         | MySQL username                           | `root`           |
| `DB_PASSWORD`     | MySQL password                           | *(required)*     |
| `DB_NAME`         | Database name                            | `aipredictor_db` |
| `JWT_SECRET`      | Secret key for JWT signing               | *(required)*     |
| `JWT_EXPIRES_IN`  | Token expiry duration                    | `7d`             |
| `PORT`            | Backend server port                      | `5000`           |
| `NODE_ENV`        | Environment (`development`/`production`) | `development`    |
| `FRONTEND_ORIGIN` | Allowed CORS origin                      | `*`              |

> ⚠️ **Never commit your `.env` file.** It is already excluded by `.gitignore`.

---

## 🗄️ Database Setup

The `database/` folder contains the SQL schema. If `seed.js` doesn't auto-create tables, run the schema manually:

```bash
mysql -u root -p aipredictor_db < database/schema.sql
```

Then run the seeder to populate sample data:

```bash
cd server
node seed.js
```

---

## 🏃 Running the App

| Step | Command | Location |
|------|---------|----------|
| Install deps | `npm install` | `server/` |
| Start backend | `npm run dev` | `server/` |
| Open frontend | Open `index.html` in browser | project root |

---

## 👥 User Roles

| Role    | Login Page             | Default Credentials (after seed) |
|---------|------------------------|-----------------------------------|
| Admin   | `admin-login.html`     | Check `seed.js` for admin details |
| Faculty | `faculty-login.html`   | Check `seed.js` for faculty details |
| Student | `student-login.html`   | Check `seed.js` for student details |

---

## 📄 License

This project is for academic purposes.
