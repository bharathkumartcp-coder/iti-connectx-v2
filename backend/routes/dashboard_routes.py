from decimal import Decimal
from flask import Blueprint, g, jsonify, request
from auth import auth_required
from db import db_cursor

dashboard_bp = Blueprint("dashboard", __name__)


def _to_number(val):
    if val is None:
        return 0
    if isinstance(val, Decimal):
        return float(val)
    return val


def _scope_clause(user: dict, requested_iti_id=None, alias="b"):
    if user["role"] == "iti_admin":
        return f"WHERE {alias}.iti_id = %s", [user["iti_id"]]
    if requested_iti_id and requested_iti_id != "all":
        try:
            return f"WHERE {alias}.iti_id = %s", [int(requested_iti_id)]
        except ValueError:
            pass
    return "", []


@dashboard_bp.route("/summary", methods=["GET"])
@auth_required
def get_summary():
    """Return live dashboard analytics strictly computed from MySQL records."""
    user = g.current_user
    req_iti = request.args.get("iti_id")
    req_year = (request.args.get("academic_year") or "").strip()

    clauses = []
    params = []

    if user["role"] == "iti_admin":
        clauses.append("b.iti_id = %s")
        params.append(user["iti_id"])
    elif req_iti and req_iti != "all":
        try:
            clauses.append("b.iti_id = %s")
            params.append(int(req_iti))
        except ValueError:
            pass

    if req_year and req_year != "all":
        clauses.append("b.academic_year = %s")
        params.append(req_year)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    with db_cursor() as cur:
        # 1. Core KPI metrics
        cur.execute(
            f"""
            SELECT
                COUNT(*) AS total_beneficiaries,
                SUM(CASE WHEN b.category = 'SC' THEN 1 ELSE 0 END) AS sc_count,
                SUM(CASE WHEN b.category = 'ST' THEN 1 ELSE 0 END) AS st_count,
                SUM(CASE WHEN b.gender = 'Female' THEN 1 ELSE 0 END) AS female_count,
                SUM(CASE WHEN b.gender = 'Male' THEN 1 ELSE 0 END) AS male_count,
                SUM(CASE WHEN b.beneficiary_status = 'Disbursed' THEN 1 ELSE 0 END) AS disbursed_count,
                SUM(CASE WHEN b.beneficiary_status IN ('Approved', 'Disbursed', 'Completed') THEN 1 ELSE 0 END) AS approved_or_beyond,
                SUM(CASE WHEN b.beneficiary_status = 'Active' THEN 1 ELSE 0 END) AS active_count,
                SUM(CASE WHEN b.beneficiary_status = 'Pending Verification' THEN 1 ELSE 0 END) AS pending_count,
                SUM(CASE WHEN b.beneficiary_status = 'Completed' THEN 1 ELSE 0 END) AS completed_count,
                COALESCE(SUM(b.scholarship_amount), 0) AS total_scholarship_amount,
                COALESCE(SUM(CASE WHEN b.beneficiary_status IN ('Disbursed', 'Completed') THEN b.scholarship_amount ELSE 0 END), 0) AS disbursed_amount
            FROM beneficiaries b
            {where_sql}
            """,
            params,
        )
        kpi_raw = cur.fetchone()

        kpis = {k: _to_number(v) for k, v in kpi_raw.items()}
        kpis["sc_count"] = int(kpis["sc_count"])
        kpis["st_count"] = int(kpis["st_count"])
        kpis["female_count"] = int(kpis["female_count"])
        kpis["male_count"] = int(kpis["male_count"])
        kpis["disbursed_count"] = int(kpis["disbursed_count"])
        kpis["approved_or_beyond"] = int(kpis["approved_or_beyond"])
        kpis["active_count"] = int(kpis["active_count"])
        kpis["pending_count"] = int(kpis["pending_count"])
        kpis["completed_count"] = int(kpis["completed_count"])
        kpis["total_beneficiaries"] = int(kpis["total_beneficiaries"])

        # 2. System totals for Super Admin / District Officer
        cur.execute("SELECT COUNT(*) AS cnt, SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active_cnt FROM itis")
        iti_counts = cur.fetchone()
        kpis["total_itis"] = int(iti_counts["cnt"] or 0)
        kpis["active_itis"] = int(iti_counts["active_cnt"] or 0)

        if user["role"] == "super_admin":
            cur.execute(
                """
                SELECT
                    COUNT(*) AS total_users,
                    SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active_users,
                    SUM(CASE WHEN role = 'iti_admin' THEN 1 ELSE 0 END) AS iti_admins,
                    SUM(CASE WHEN role = 'district_officer' THEN 1 ELSE 0 END) AS district_officers,
                    SUM(CASE WHEN role = 'super_admin' THEN 1 ELSE 0 END) AS super_admins
                FROM users
                """
            )
            u_counts = cur.fetchone()
            kpis["users_summary"] = {k: int(v or 0) for k, v in u_counts.items()}

        # 3. Category distribution
        cur.execute(
            f"""
            SELECT b.category AS label, COUNT(*) AS count
            FROM beneficiaries b
            {where_sql}
            GROUP BY b.category
            ORDER BY b.category
            """,
            params,
        )
        by_category = cur.fetchall()

        # 4. Gender distribution
        cur.execute(
            f"""
            SELECT b.gender AS label, COUNT(*) AS count
            FROM beneficiaries b
            {where_sql}
            GROUP BY b.gender
            ORDER BY count DESC
            """,
            params,
        )
        by_gender = cur.fetchall()

        # 5. Status breakdown
        cur.execute(
            f"""
            SELECT b.beneficiary_status AS label, COUNT(*) AS count
            FROM beneficiaries b
            {where_sql}
            GROUP BY b.beneficiary_status
            ORDER BY count DESC
            """,
            params,
        )
        by_status = cur.fetchall()

        # 6. Course-wise breakdown (with SC/ST split)
        cur.execute(
            f"""
            SELECT
                b.course,
                COUNT(*) AS total,
                SUM(CASE WHEN b.category = 'SC' THEN 1 ELSE 0 END) AS sc_count,
                SUM(CASE WHEN b.category = 'ST' THEN 1 ELSE 0 END) AS st_count,
                SUM(CASE WHEN b.gender = 'Female' THEN 1 ELSE 0 END) AS female_count
            FROM beneficiaries b
            {where_sql}
            GROUP BY b.course
            ORDER BY total DESC, b.course ASC
            """,
            params,
        )
        by_course = [
            {
                "course": r["course"],
                "total": int(r["total"]),
                "sc_count": int(r["sc_count"]),
                "st_count": int(r["st_count"]),
                "female_count": int(r["female_count"]),
            }
            for r in cur.fetchall()
        ]

        # 7. Academic year trend
        year_clauses = []
        year_params = []
        if user["role"] == "iti_admin":
            year_clauses.append("b.iti_id = %s")
            year_params.append(user["iti_id"])
        elif req_iti and req_iti != "all":
            try:
                year_clauses.append("b.iti_id = %s")
                year_params.append(int(req_iti))
            except ValueError:
                pass
        year_where = f"WHERE {' AND '.join(year_clauses)}" if year_clauses else ""

        cur.execute(
            f"""
            SELECT
                b.academic_year,
                COUNT(*) AS total,
                SUM(CASE WHEN b.category = 'SC' THEN 1 ELSE 0 END) AS sc_count,
                SUM(CASE WHEN b.category = 'ST' THEN 1 ELSE 0 END) AS st_count,
                COALESCE(SUM(b.scholarship_amount), 0) AS total_amount
            FROM beneficiaries b
            {year_where}
            GROUP BY b.academic_year
            ORDER BY b.academic_year ASC
            """,
            year_params,
        )
        by_year = [
            {
                "academic_year": r["academic_year"],
                "total": int(r["total"]),
                "sc_count": int(r["sc_count"]),
                "st_count": int(r["st_count"]),
                "total_amount": _to_number(r["total_amount"]),
            }
            for r in cur.fetchall()
        ]

        # 8. ITI-wise comparison (scoped to own ITI for iti_admin)
        iti_join_filter = "AND b.academic_year = %s" if (req_year and req_year != "all") else ""
        iti_params = [req_year] if (req_year and req_year != "all") else []
        iti_where = ""
        if user["role"] == "iti_admin":
            iti_where = "WHERE i.id = %s"
            iti_params.append(user["iti_id"])

        cur.execute(
            f"""
            SELECT
                i.id,
                i.code,
                i.short_name,
                i.name,
                i.capacity,
                i.is_active,
                COUNT(b.id) AS total,
                SUM(CASE WHEN b.category = 'SC' THEN 1 ELSE 0 END) AS sc_count,
                SUM(CASE WHEN b.category = 'ST' THEN 1 ELSE 0 END) AS st_count,
                SUM(CASE WHEN b.gender = 'Female' THEN 1 ELSE 0 END) AS female_count,
                SUM(CASE WHEN b.beneficiary_status = 'Disbursed' THEN 1 ELSE 0 END) AS disbursed_count,
                SUM(CASE WHEN b.beneficiary_status = 'Pending Verification' THEN 1 ELSE 0 END) AS pending_count,
                COALESCE(SUM(b.scholarship_amount), 0) AS total_amount
            FROM itis i
            LEFT JOIN beneficiaries b ON b.iti_id = i.id {iti_join_filter}
            {iti_where}
            GROUP BY i.id, i.code, i.short_name, i.name, i.capacity, i.is_active
            ORDER BY total DESC, i.short_name ASC
            """,
            iti_params,
        )
        by_iti = [
            {
                "id": r["id"],
                "code": r["code"],
                "short_name": r["short_name"],
                "name": r["name"],
                "capacity": int(r["capacity"]),
                "is_active": bool(r["is_active"]),
                "total": int(r["total"] or 0),
                "sc_count": int(r["sc_count"] or 0),
                "st_count": int(r["st_count"] or 0),
                "female_count": int(r["female_count"] or 0),
                "disbursed_count": int(r["disbursed_count"] or 0),
                "pending_count": int(r["pending_count"] or 0),
                "total_amount": _to_number(r["total_amount"]),
            }
            for r in cur.fetchall()
        ]

        # 9. Recent registrations
        cur.execute(
            f"""
            SELECT
                b.id,
                b.student_id,
                b.name,
                b.category,
                b.course,
                b.academic_year,
                b.beneficiary_status,
                b.scholarship_amount,
                b.created_at,
                i.short_name AS iti_short_name
            FROM beneficiaries b
            INNER JOIN itis i ON i.id = b.iti_id
            {where_sql}
            ORDER BY b.created_at DESC, b.id DESC
            LIMIT 6
            """,
            params,
        )
        recent = []
        for r in cur.fetchall():
            recent.append(
                {
                    **r,
                    "scholarship_amount": _to_number(r["scholarship_amount"]),
                    "created_at": r["created_at"].isoformat() if r.get("created_at") else None,
                }
            )

    return jsonify(
        {
            "scope": {
                "role": user["role"],
                "iti_id": user["iti_id"] if user["role"] == "iti_admin" else req_iti,
                "iti_name": user["iti_name"] if user["role"] == "iti_admin" else "All ITIs",
                "academic_year": req_year or "all",
            },
            "kpis": kpis,
            "charts": {
                "by_category": by_category,
                "by_gender": by_gender,
                "by_status": by_status,
                "by_course": by_course,
                "by_year": by_year,
                "by_iti": by_iti,
            },
            "recent_beneficiaries": recent,
        }
    )


@dashboard_bp.route("/comparison", methods=["GET"])
@auth_required
def get_comparison():
    """Detailed ITI x Course comparison matrix for District Officers and Super Admins."""
    user = g.current_user
    if user["role"] == "iti_admin":
        return jsonify({"error": "ITI comparison across institutes is restricted to District Officers and Super Admins."}), 403

    req_year = (request.args.get("academic_year") or "").strip()
    year_sql = "WHERE b.academic_year = %s" if (req_year and req_year != "all") else ""
    year_params = [req_year] if (req_year and req_year != "all") else []

    with db_cursor() as cur:
        cur.execute(
            f"""
            SELECT
                i.id AS iti_id,
                i.short_name AS iti_short_name,
                i.name AS iti_name,
                b.course,
                COUNT(*) AS total,
                SUM(CASE WHEN b.category = 'SC' THEN 1 ELSE 0 END) AS sc_count,
                SUM(CASE WHEN b.category = 'ST' THEN 1 ELSE 0 END) AS st_count
            FROM beneficiaries b
            INNER JOIN itis i ON i.id = b.iti_id
            {year_sql}
            GROUP BY i.id, i.short_name, i.name, b.course
            ORDER BY i.short_name ASC, b.course ASC
            """,
            year_params,
        )
        matrix = [
            {
                "iti_id": r["iti_id"],
                "iti_short_name": r["iti_short_name"],
                "iti_name": r["iti_name"],
                "course": r["course"],
                "total": int(r["total"]),
                "sc_count": int(r["sc_count"]),
                "st_count": int(r["st_count"]),
            }
            for r in cur.fetchall()
        ]

    return jsonify({"matrix": matrix, "academic_year": req_year or "all"})
