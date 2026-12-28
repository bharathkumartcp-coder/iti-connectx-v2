"""
Database initializer and seed generator for ITI ConnectX (KKH-37).

Usage:
  python init_db.py              # Create database, apply schema.sql, seed 5 ITIs, 7 users, 60 beneficiaries
  python init_db.py --reset      # Drop and recreate all tables with fresh sample data
  python init_db.py --export-sql # Regenerate database/seed.sql with real Werkzeug password hashes
"""

import argparse
from pathlib import Path
import random
from auth import hash_password
from config import Config
from db import get_connection

ROOT_DIR = Path(__file__).resolve().parent.parent
SCHEMA_PATH = ROOT_DIR / "database" / "schema.sql"
SEED_PATH = ROOT_DIR / "database" / "seed.sql"

ITIS_DATA = [
    (
        "ITI-NGL",
        "Government Industrial Training Institute, Nagercoil",
        "Nagercoil",
        "Kanyakumari",
        "Konam Road, Nagercoil, Tamil Nadu 629004",
        "principal.nagercoil@iticonnectx.gov.in",
        "04652-260101",
        "Dr. S. Murugesan",
        240,
    ),
    (
        "ITI-THK",
        "Government Industrial Training Institute, Thuckalay",
        "Thuckalay",
        "Kanyakumari",
        "NH-66 Main Road, Thuckalay, Tamil Nadu 629175",
        "principal.thuckalay@iticonnectx.gov.in",
        "04651-250202",
        "Mr. K. Rajendran",
        180,
    ),
    (
        "ITI-KZT",
        "Government Industrial Training Institute, Kuzhithurai",
        "Kuzhithurai",
        "Kanyakumari",
        "Vettuvenni Junction, Kuzhithurai, Tamil Nadu 629163",
        "principal.kuzhithurai@iticonnectx.gov.in",
        "04651-260303",
        "Mrs. R. Meenakshi",
        160,
    ),
    (
        "ITI-MTD",
        "Government Industrial Training Institute, Marthandam",
        "Marthandam",
        "Kanyakumari",
        "College Road, Marthandam, Tamil Nadu 629165",
        "principal.marthandam@iticonnectx.gov.in",
        "04651-270404",
        "Mr. A. Subramanian",
        175,
    ),
    (
        "ITI-CLC",
        "Government Industrial Training Institute, Colachel",
        "Colachel",
        "Kanyakumari",
        "Harbour Approach Road, Colachel, Tamil Nadu 629251",
        "principal.colachel@iticonnectx.gov.in",
        "04651-225505",
        "Mrs. L. Saraswathi",
        140,
    ),
]

DEMO_USERS = [
    ("Dr. Kavitha Raman", "superadmin", "superadmin@iticonnectx.gov.in", "Admin@123", "super_admin", None, "State Portal Super Administrator"),
    ("Mr. Velmurugan Pillai", "district_officer", "dsto@iticonnectx.gov.in", "Officer@123", "district_officer", None, "District Skill Training Officer"),
    ("Mr. S. Arun Kumar", "iti_nagercoil", "admin.nagercoil@iticonnectx.gov.in", "Iti@123", "iti_admin", "ITI-NGL", "ITI Administrator - Nagercoil"),
    ("Mrs. P. Deepa", "iti_thuckalay", "admin.thuckalay@iticonnectx.gov.in", "Iti@123", "iti_admin", "ITI-THK", "ITI Administrator - Thuckalay"),
    ("Mr. M. Selvam", "iti_kuzhithurai", "admin.kuzhithurai@iticonnectx.gov.in", "Iti@123", "iti_admin", "ITI-KZT", "ITI Administrator - Kuzhithurai"),
    ("Mrs. V. Anitha", "iti_marthandam", "admin.marthandam@iticonnectx.gov.in", "Iti@123", "iti_admin", "ITI-MTD", "ITI Administrator - Marthandam"),
    ("Mr. T. Karthik", "iti_colachel", "admin.colachel@iticonnectx.gov.in", "Iti@123", "iti_admin", "ITI-CLC", "ITI Administrator - Colachel"),
]

MALE_NAMES = [
    "Aravindh S", "Karthikeyan R", "Dinesh Kumar M", "Suresh Babu K", "Manikandan P",
    "Praveen Raj T", "Vigneshwaran N", "Sathish Kumar V", "Muthukumar S", "Raghavendra K",
    "Bala Murugan A", "Harishankar P", "Naveen Kumar R", "Gowtham S", "Kishore M",
    "Santhosh Kumar V", "Lokeshwaran B", "Surya Prakash T", "Jeevith K", "Elangovan S",
    "Prabakaran M", "Saravanan R", "Tamilarasan P", "Yuvaraj N", "Vijayakumar K",
    "Nirmal Raj A", "Chandru S", "Hariharan M", "Senthil Nathan K", "Ashwin Kumar R",
]

FEMALE_NAMES = [
    "Priyadharshini S", "Divya Bharathi M", "Keerthana R", "Aishwarya K", "Nandhini P",
    "Swetha T", "Janani V", "Pavithra S", "Revathi K", "Shalini M",
    "Monisha R", "Soundarya N", "Deepika S", "Anusuya P", "Malathi K",
    "Harini T", "Kavya M", "Gayathri V", "Subhashini R", "Bhuvaneswari S",
    "Suganya K", "Abirami N", "Kowsalya P", "Vennila M", "Vidhya S",
    "Lakshmi Priya R", "Nithya K", "Tamilselvi T", "Menaka S", "Ramya V",
]

GUARDIAN_NAMES = [
    "Sundaram P", "Ramakrishnan S", "Muthuvel K", "Shanmugam T", "Narayanan R",
    "Palaniappan M", "Periyasamy V", "Govindaraj N", "Thirumalai A", "Veerappan K",
    "Mariappan S", "Arumugam R", "Paramasivam P", "Sivakumar M", "Balasubramanian T",
]

COURSES = [
    "Electrician",
    "Fitter",
    "Welder",
    "COPA",
    "Mechanic Motor Vehicle",
    "Electronics Mechanic",
    "Draughtsman Civil",
    "Plumber",
]

SCHEMES_BY_CATEGORY = {
    "SC": [
        ("Post-Matric SC Scholarship", 12500.00),
        ("SC Skill Stipend & Toolkit Grant", 14000.00),
        ("State Adi Dravidar Welfare Support", 15000.00),
    ],
    "ST": [
        ("Post-Matric ST Scholarship", 13500.00),
        ("ST Tribal Vocational Stipend", 16000.00),
        ("Integrated Tribal Skill Allowance", 15500.00),
    ],
}

STATUSES = [
    "Disbursed",
    "Disbursed",
    "Approved",
    "Approved",
    "Active",
    "Active",
    "Pending Verification",
    "Completed",
    "Inactive",
]


def build_beneficiaries():
    """Generate 60 realistic fictional SC/ST beneficiary records across all 5 ITIs."""
    rng = random.Random(202637)
    distribution = [
        ("ITI-NGL", 15),
        ("ITI-THK", 12),
        ("ITI-KZT", 11),
        ("ITI-MTD", 12),
        ("ITI-CLC", 10),
    ]
    years = ["2024-25", "2025-26", "2026-27"]
    year_weights = [0.22, 0.43, 0.35]

    male_idx = 0
    female_idx = 0
    records = []

    for iti_code, count in distribution:
        short_code = iti_code.replace("ITI-", "")
        for seq in range(1, count + 1):
            is_female = (seq % 2 == 0) if rng.random() < 0.8 else rng.random() < 0.45
            if is_female:
                gender = "Female"
                name = FEMALE_NAMES[female_idx % len(FEMALE_NAMES)]
                female_idx += 1
            else:
                gender = "Male"
                name = MALE_NAMES[male_idx % len(MALE_NAMES)]
                male_idx += 1

            category = "SC" if rng.random() < 0.65 else "ST"
            course = COURSES[(seq + len(records)) % len(COURSES)]
            academic_year = rng.choices(years, weights=year_weights, k=1)[0]
            year_prefix = academic_year.split("-")[0]

            student_id = f"ICX-{short_code}-{year_prefix}-{seq:03d}"
            admission_number = f"ADM-{short_code}-{year_prefix[2:]}-{100 + seq * 3}"

            if academic_year == "2024-25":
                status = rng.choices(["Completed", "Disbursed", "Approved"], weights=[0.5, 0.4, 0.1], k=1)[0]
            elif academic_year == "2026-27":
                status = rng.choices(["Pending Verification", "Active", "Approved", "Disbursed"], weights=[0.35, 0.35, 0.2, 0.1], k=1)[0]
            else:
                status = rng.choice(STATUSES)

            scheme_name, amount = rng.choice(SCHEMES_BY_CATEGORY[category])
            dob_year = rng.randint(2002, 2008)
            dob_month = rng.randint(1, 12)
            dob_day = rng.randint(1, 28)
            dob = f"{dob_year:04d}-{dob_month:02d}-{dob_day:02d}"

            phone = f"9{rng.randint(100000000, 999999999)}"
            slug = name.lower().replace(" ", ".").replace("..", ".")
            email = f"{slug}.{seq}@student.example.in"
            guardian = rng.choice(GUARDIAN_NAMES)

            remarks_map = {
                "Disbursed": "Scholarship amount credited via DBT to verified bank account.",
                "Approved": "District verification complete; queued for DBT batch disbursement.",
                "Pending Verification": "Awaiting community certificate verification by ITI admin.",
                "Active": "Currently enrolled and meeting attendance criteria (>80%).",
                "Completed": "Training completed and NCVT trade certificate issued.",
                "Inactive": "Temporarily paused training due to medical leave.",
            }

            records.append(
                {
                    "student_id": student_id,
                    "name": name,
                    "iti_code": iti_code,
                    "admission_number": admission_number,
                    "gender": gender,
                    "category": category,
                    "course": course,
                    "academic_year": academic_year,
                    "beneficiary_status": status,
                    "date_of_birth": dob,
                    "phone": phone,
                    "email": email,
                    "guardian_name": guardian,
                    "scheme_name": scheme_name,
                    "scholarship_amount": amount,
                    "remarks": remarks_map[status],
                }
            )

    return records


def _sql_str(val):
    if val is None:
        return "NULL"
    escaped = str(val).replace("\\", "\\\\").replace("'", "''")
    return f"'{escaped}'"


def export_seed_sql():
    """Generate database/seed.sql with real Werkzeug PBKDF2-SHA256 password hashes."""
    lines = [
        "-- =====================================================================",
        "-- ITI ConnectX - Fictional Sample Data (60 Beneficiaries across 5 ITIs)",
        "-- Generated with Werkzeug PBKDF2-SHA256 password hashes",
        "-- =====================================================================",
        "USE `iti_connectx`;",
        "",
        "-- 1. Insert 5 Government ITIs",
    ]
    for code, name, short_name, district, address, email, phone, principal, capacity in ITIS_DATA:
        lines.append(
            "INSERT INTO `itis` (`code`, `name`, `short_name`, `district`, `address`, `contact_email`, `contact_phone`, `principal_name`, `capacity`, `is_active`) VALUES "
            f"({_sql_str(code)}, {_sql_str(name)}, {_sql_str(short_name)}, {_sql_str(district)}, {_sql_str(address)}, {_sql_str(email)}, {_sql_str(phone)}, {_sql_str(principal)}, {capacity}, 1);"
        )

    lines.append("")
    lines.append("-- 2. Insert Demo User Accounts (all 3 roles)")
    lines.append("-- Demo Credentials:")
    lines.append("--   superadmin       / Admin@123")
    lines.append("--   district_officer / Officer@123")
    lines.append("--   iti_nagercoil    / Iti@123 (same password for thuckalay, kuzhithurai, marthandam, colachel)")
    for full_name, username, email, plain_pw, role, iti_code, designation in DEMO_USERS:
        pw_hash = hash_password(plain_pw)
        iti_expr = f"(SELECT id FROM `itis` WHERE `code` = {_sql_str(iti_code)} LIMIT 1)" if iti_code else "NULL"
        lines.append(
            "INSERT INTO `users` (`full_name`, `username`, `email`, `password_hash`, `role`, `iti_id`, `designation`, `is_active`) VALUES "
            f"({_sql_str(full_name)}, {_sql_str(username)}, {_sql_str(email)}, {_sql_str(pw_hash)}, {_sql_str(role)}, {iti_expr}, {_sql_str(designation)}, 1);"
        )

    lines.append("")
    lines.append("-- 3. Insert 60 Fictional SC/ST Student Beneficiaries")
    for rec in build_beneficiaries():
        iti_expr = f"(SELECT id FROM `itis` WHERE `code` = {_sql_str(rec['iti_code'])} LIMIT 1)"
        admin_username = f"iti_{rec['iti_code'].replace('ITI-', '').lower()}"
        creator_map = {
            "iti_ngl": "iti_nagercoil",
            "iti_thk": "iti_thuckalay",
            "iti_kzt": "iti_kuzhithurai",
            "iti_mtd": "iti_marthandam",
            "iti_clc": "iti_colachel",
        }
        creator = creator_map.get(admin_username, "superadmin")
        creator_expr = f"(SELECT id FROM `users` WHERE `username` = {_sql_str(creator)} LIMIT 1)"
        lines.append(
            "INSERT INTO `beneficiaries` (`student_id`, `name`, `iti_id`, `admission_number`, `gender`, `category`, `course`, `academic_year`, `beneficiary_status`, `date_of_birth`, `phone`, `email`, `guardian_name`, `scheme_name`, `scholarship_amount`, `remarks`, `created_by`) VALUES "
            f"({_sql_str(rec['student_id'])}, {_sql_str(rec['name'])}, {iti_expr}, {_sql_str(rec['admission_number'])}, {_sql_str(rec['gender'])}, {_sql_str(rec['category'])}, {_sql_str(rec['course'])}, {_sql_str(rec['academic_year'])}, {_sql_str(rec['beneficiary_status'])}, {_sql_str(rec['date_of_birth'])}, {_sql_str(rec['phone'])}, {_sql_str(rec['email'])}, {_sql_str(rec['guardian_name'])}, {_sql_str(rec['scheme_name'])}, {rec['scholarship_amount']:.2f}, {_sql_str(rec['remarks'])}, {creator_expr});"
        )

    SEED_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Generated {SEED_PATH} with {len(ITIS_DATA)} ITIs, {len(DEMO_USERS)} users, and {len(build_beneficiaries())} beneficiaries.")


def _execute_sql_file(cursor, path: Path):
    sql_text = path.read_text(encoding="utf-8")
    statements = []
    current = []
    for line in sql_text.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("--"):
            continue
        current.append(line)
        if stripped.endswith(";"):
            statements.append("\n".join(current).strip().rstrip(";"))
            current = []
    for stmt in statements:
        if stmt:
            cursor.execute(stmt)


def initialize_database(reset: bool = False):
    print(f"Connecting to MySQL at {Config.DB_HOST}:{Config.DB_PORT} as '{Config.DB_USER}'...")
    conn = get_connection(include_db=False)
    cur = conn.cursor()
    try:
        cur.execute(
            f"CREATE DATABASE IF NOT EXISTS `{Config.DB_NAME}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
        )
        cur.execute(f"USE `{Config.DB_NAME}`")

        cur.execute("SHOW TABLES LIKE 'beneficiaries'")
        exists = cur.fetchone() is not None

        if exists and not reset:
            cur.execute("SELECT COUNT(*) AS cnt FROM beneficiaries")
            cnt = cur.fetchone()["cnt"]
            print(f"Database '{Config.DB_NAME}' already initialized with {cnt} beneficiaries. Use --reset to recreate.")
            return

        print("Applying database/schema.sql...")
        _execute_sql_file(cur, SCHEMA_PATH)

        if not SEED_PATH.exists():
            export_seed_sql()

        print("Applying database/seed.sql...")
        _execute_sql_file(cur, SEED_PATH)

        conn.commit()
        cur.execute("SELECT COUNT(*) AS cnt FROM itis")
        n_itis = cur.fetchone()["cnt"]
        cur.execute("SELECT COUNT(*) AS cnt FROM users")
        n_users = cur.fetchone()["cnt"]
        cur.execute("SELECT COUNT(*) AS cnt FROM beneficiaries")
        n_ben = cur.fetchone()["cnt"]
        print(f"Success! '{Config.DB_NAME}' ready: {n_itis} ITIs, {n_users} users, {n_ben} beneficiaries.")
    finally:
        cur.close()
        conn.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Initialize ITI ConnectX MySQL database.")
    parser.add_argument("--reset", action="store_true", help="Drop and recreate tables with fresh seed data.")
    parser.add_argument("--export-sql", action="store_true", help="Regenerate database/seed.sql.")
    args = parser.parse_args()

    if args.export_sql:
        export_seed_sql()
    else:
        initialize_database(reset=args.reset)
