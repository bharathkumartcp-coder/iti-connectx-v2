# ITI ConnectX – Unified Beneficiary Intelligence & Management Platform

**Hackathon Problem Statement:** `KKH-37`

A full-stack government technology platform designed to centralise, manage, verify, and analyse SC/ST student beneficiary data across multiple Industrial Training Institutes (ITIs). It replaces fragmented phone calls, letters, and email spreadsheets with a unified MySQL database, secure Role-Based Access Control (RBAC), interactive Chart.js analytics, and Excel-compatible CSV exports.

> **Disclaimer:** All institutes, user accounts, and student records included in this repository are **fictional dummy data** created strictly for hackathon demonstration.

---

## Key Features

- **Role-Based Access Control (3 Roles):**
  - **ITI Administrator:** Manages beneficiary records strictly isolated to their own ITI, views institute analytics, and exports institute-level CSV reports.
  - **District Skill Training Officer:** Consolidated read-only oversight across all ITIs, ITI-wise & course-wise comparison matrix, interactive analytics, and consolidated report exports.
  - **Super Administrator:** Full system oversight, ITI account management (add/edit/deactivate/delete), user provisioning & role management, plus full beneficiary control.
- **Centralised MySQL Database (`iti_connectx`):** Properly normalised `itis`, `users`, and `beneficiaries` tables with foreign keys, indexes, and unique constraints.
- **Live Database Analytics:** Every KPI card, chart, and comparison matrix is computed dynamically from real MySQL queries (zero hardcoded dashboard numbers).
- **Security Best Practices:** Werkzeug `pbkdf2:sha256` password hashing, signed JWT authentication, role-based decorators, server-side input validation, strict ITI-level isolation, and 100% parameterised SQL queries (`PyMySQL`).
- **Complete Beneficiary CRUD:** Search, multi-filter (ITI, category, gender, course, academic year, status), sorting, pagination, auto Student ID generator, printable detail profile, and inline form validation.
- **Excel-Compatible Reports:** One-click UTF-8 BOM CSV exports for detailed beneficiaries, ITI-wise summary, and course-wise category summary.
- **Responsive Gov-Tech UI:** Navy blue, white, and light blue theme with collapsible mobile sidebar, toast notifications, loading states, and crisp modals.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite 6, Chart.js (`react-chartjs-2`), Lucide Icons, Modern CSS |
| Backend | Python 3.13+, Flask 3.1, Flask-CORS, PyJWT, Werkzeug Security |
| Database | MySQL 8.0+ / MariaDB 10.4+ (via `PyMySQL`) |
| Exports | UTF-8 BOM CSV (Excel & LibreOffice compatible) |

---

## Project Structure

```text
iti-connectx/
├── database/
│   ├── schema.sql          # MySQL schema (itis, users, beneficiaries)
│   └── seed.sql            # 5 ITIs, 7 users, 60 fictional SC/ST beneficiaries
├── backend/
│   ├── app.py              # Flask app factory & REST API blueprint registration
│   ├── config.py           # Environment config loader
│   ├── db.py               # PyMySQL connection & DictCursor helper
│   ├── auth.py             # Password hashing, JWT tokens, RBAC decorators
│   ├── validators.py       # Strict server-side input validators
│   ├── init_db.py          # Automated DB setup & seed generator
│   ├── routes/
│   │   ├── auth_routes.py
│   │   ├── beneficiary_routes.py
│   │   ├── dashboard_routes.py
│   │   ├── iti_routes.py
│   │   ├── user_routes.py
│   │   └── report_routes.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/client.js
│   │   ├── context/ (AuthContext, ToastContext)
│   │   ├── components/ (Sidebar, Topbar, StatCard, Charts, Modals)
│   │   ├── pages/ (Login, Dashboard, Beneficiaries, Comparison, Reports, ITIs, Users, Profile)
│   │   ├── utils/format.js
│   │   ├── index.css
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   ├── vite.config.js
│   └── .env.example
├── .env.example
└── README.md
```

---

## Demo Login Credentials

| Role | Username | Password | Data Scope |
| --- | --- | --- | --- |
| **Super Administrator** | `superadmin` | `Admin@123` | All ITIs + User & ITI Management |
| **District Skill Training Officer** | `district_officer` | `Officer@123` | All 5 ITIs (Consolidated Analytics & Reports) |
| **ITI Admin – Nagercoil** | `iti_nagercoil` | `Iti@123` | Nagercoil ITI only |
| **ITI Admin – Thuckalay** | `iti_thuckalay` | `Iti@123` | Thuckalay ITI only |
| **ITI Admin – Kuzhithurai** | `iti_kuzhithurai` | `Iti@123` | Kuzhithurai ITI only |
| **ITI Admin – Marthandam** | `iti_marthandam` | `Iti@123` | Marthandam ITI only |
| **ITI Admin – Colachel** | `iti_colachel` | `Iti@123` | Colachel ITI only |

---

## Installation & Execution Guide

### 1. Start MySQL
- If using **XAMPP**: Open XAMPP Control Panel and click **Start** next to **MySQL** (port `3306`).
- If using **MySQL Server / Service**: Ensure the MySQL service is running.

### 2. Configure & Initialise Backend

```powershell
cd backend

# Create virtual environment (first time only)
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# Install Python dependencies
pip install -r requirements.txt

# Copy environment variables
Copy-Item .env.example .env
# Edit .env if your MySQL user/password differs from root / empty

# Create database, apply schema.sql, and load 5 ITIs + 7 users + 60 beneficiaries
python init_db.py

# Start Flask REST API on http://127.0.0.1:5000
python app.py
```

> **Alternative SQL import:** You can also import `database/schema.sql` followed by `database/seed.sql` directly inside **phpMyAdmin** or **MySQL Workbench**.
>
> To reset sample data back to defaults at any time:
> ```powershell
> python init_db.py --reset
> ```

### 3. Configure & Run Frontend

Open a second terminal:

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Visit **http://localhost:5173** in your browser. Vite automatically proxies `/api` requests to the Flask server running on `http://127.0.0.1:5000`.

### 4. Production Build Check

```powershell
cd frontend
npm run build
```

---

## REST API Overview

| Group | Endpoints | Access |
| --- | --- | --- |
| Health | `GET /api/health` | Public |
| Auth | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `POST /api/auth/change-password` | Authenticated |
| Beneficiaries | `GET /api/beneficiaries`, `GET /api/beneficiaries/meta`, `GET /api/beneficiaries/next-id`, `GET /api/beneficiaries/:id` | All Roles (ITI-isolated for `iti_admin`) |
| Beneficiary Write | `POST /api/beneficiaries`, `PUT /api/beneficiaries/:id`, `DELETE /api/beneficiaries/:id` | `iti_admin` (own ITI), `super_admin` |
| Dashboard | `GET /api/dashboard/summary` (All), `GET /api/dashboard/comparison` | Officer / Super Admin for comparison |
| ITIs | `GET /api/itis`, `POST /api/itis`, `PUT /api/itis/:id`, `DELETE /api/itis/:id` | `super_admin` for write |
| Users | `GET /api/users`, `POST /api/users`, `PUT /api/users/:id`, `DELETE /api/users/:id` | `super_admin` only |
| Reports | `GET /api/reports/beneficiaries.csv`, `GET /api/reports/summary.csv`, `GET /api/reports/course-summary.csv` | All Roles (ITI-isolated for `iti_admin`) |

---

## Built For

**Hackathon Problem Statement KKH-37** — Demonstrating unified, transparent, and data-driven SC/ST beneficiary management across Industrial Training Institutes.
