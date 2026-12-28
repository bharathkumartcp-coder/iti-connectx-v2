import csv
import io
from datetime import datetime
from flask import Blueprint, Response, g, request
from auth import auth_required
from db import db_cursor
from routes.beneficiary_routes import _build_filters

report_bp = Blueprint("reports", __name__)


def _csv_response(rows: list, headers: list, filename: str) -> Response:
    """Return an Excel-compatible UTF-8 BOM CSV download."""
    buffer = io.StringIO()
    # Add UTF-8 BOM so Microsoft Excel opens special characters cleanly
    buffer.write("\ufeff")
    writer = csv.writer(buffer)
    writer.writerow(headers)
    writer.writerows(rows)
    csv_data = buffer.getvalue()
    buffer.close()

    return Response(
        csv_data,
        mimetype="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
        },
    )


@report_bp.route("/beneficiaries.csv", methods=["GET"])
@auth_required
def export_beneficiaries_csv():
    user = g.current_user
    where_sql, params = _build_filters(user, request.args)

    with db_cursor() as cur:
        cur.execute(
            f"""
            SELECT
                b.student_id,
                b.name,
                i.name AS iti_name,
                i.code AS iti_code,
                b.admission_number,
                b.gender,
                b.category,
                b.course,
                b.academic_year,
                b.beneficiary_status,
                b.date_of_birth,
                b.phone,
                b.email,
                b.guardian_name,
                b.scheme_name,
                b.scholarship_amount,
                b.remarks
            FROM beneficiaries b
            INNER JOIN itis i ON i.id = b.iti_id
            {where_sql}
            ORDER BY i.short_name ASC, b.student_id ASC
            """,
            params,
        )
        records = cur.fetchall()

    headers = [
        "Student ID",
        "Student Name",
        "ITI Name",
        "ITI Code",
        "Admission Number",
        "Gender",
        "Category",
        "Course",
        "Academic Year",
        "Beneficiary Status",
        "Date of Birth",
        "Phone",
        "Email",
        "Guardian Name",
        "Scheme Name",
        "Scholarship Amount (INR)",
        "Remarks",
    ]
    rows = [
        [
            r["student_id"],
            r["name"],
            r["iti_name"],
            r["iti_code"],
            r["admission_number"],
            r["gender"],
            r["category"],
            r["course"],
            r["academic_year"],
            r["beneficiary_status"],
            r["date_of_birth"].isoformat() if r["date_of_birth"] else "",
            r["phone"] or "",
            r["email"] or "",
            r["guardian_name"] or "",
            r["scheme_name"] or "",
            f"{float(r['scholarship_amount']):.2f}",
            r["remarks"] or "",
        ]
        for r in records
    ]

    timestamp = datetime.now().strftime("%Y%m%d_%H%M")
    scope = user["iti_short_name"].lower() if user["role"] == "iti_admin" and user.get("iti_short_name") else "consolidated"
    filename = f"iti_connectx_beneficiaries_{scope}_{timestamp}.csv"
    return _csv_response(rows, headers, filename)


@report_bp.route("/summary.csv", methods=["GET"])
@auth_required
def export_summary_csv():
    user = g.current_user
    req_year = (request.args.get("academic_year") or "").strip()

    year_filter = "AND b.academic_year = %s" if (req_year and req_year != "all") else ""
    params = [req_year] if (req_year and req_year != "all") else []
    where_sql = ""
    if user["role"] == "iti_admin":
        where_sql = "WHERE i.id = %s"
        params.append(user["iti_id"])

    with db_cursor() as cur:
        cur.execute(
            f"""
            SELECT
                i.code,
                i.name,
                i.short_name,
                i.district,
                i.capacity,
                COUNT(b.id) AS total_beneficiaries,
                SUM(CASE WHEN b.category = 'SC' THEN 1 ELSE 0 END) AS sc_count,
                SUM(CASE WHEN b.category = 'ST' THEN 1 ELSE 0 END) AS st_count,
                SUM(CASE WHEN b.gender = 'Female' THEN 1 ELSE 0 END) AS female_count,
                SUM(CASE WHEN b.gender = 'Male' THEN 1 ELSE 0 END) AS male_count,
                SUM(CASE WHEN b.beneficiary_status = 'Disbursed' THEN 1 ELSE 0 END) AS disbursed_count,
                SUM(CASE WHEN b.beneficiary_status = 'Approved' THEN 1 ELSE 0 END) AS approved_count,
                SUM(CASE WHEN b.beneficiary_status = 'Pending Verification' THEN 1 ELSE 0 END) AS pending_count,
                SUM(CASE WHEN b.beneficiary_status = 'Completed' THEN 1 ELSE 0 END) AS completed_count,
                COALESCE(SUM(b.scholarship_amount), 0) AS total_scholarship
            FROM itis i
            LEFT JOIN beneficiaries b ON b.iti_id = i.id {year_filter}
            {where_sql}
            GROUP BY i.id, i.code, i.name, i.short_name, i.district, i.capacity
            ORDER BY i.short_name ASC
            """,
            params,
        )
        records = cur.fetchall()

    headers = [
        "ITI Code",
        "ITI Name",
        "Location",
        "District",
        "Capacity",
        "Total Beneficiaries",
        "SC Count",
        "ST Count",
        "Female Count",
        "Male Count",
        "Disbursed",
        "Approved",
        "Pending Verification",
        "Completed",
        "Total Scholarship Amount (INR)",
    ]
    rows = [
        [
            r["code"],
            r["name"],
            r["short_name"],
            r["district"],
            r["capacity"],
            int(r["total_beneficiaries"] or 0),
            int(r["sc_count"] or 0),
            int(r["st_count"] or 0),
            int(r["female_count"] or 0),
            int(r["male_count"] or 0),
            int(r["disbursed_count"] or 0),
            int(r["approved_count"] or 0),
            int(r["pending_count"] or 0),
            int(r["completed_count"] or 0),
            f"{float(r['total_scholarship'] or 0):.2f}",
        ]
        for r in records
    ]

    timestamp = datetime.now().strftime("%Y%m%d_%H%M")
    filename = f"iti_connectx_iti_summary_{timestamp}.csv"
    return _csv_response(rows, headers, filename)


@report_bp.route("/course-summary.csv", methods=["GET"])
@auth_required
def export_course_summary_csv():
    user = g.current_user
    req_year = (request.args.get("academic_year") or "").strip()

    clauses = []
    params = []
    if user["role"] == "iti_admin":
        clauses.append("b.iti_id = %s")
        params.append(user["iti_id"])
    if req_year and req_year != "all":
        clauses.append("b.academic_year = %s")
        params.append(req_year)
    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    with db_cursor() as cur:
        cur.execute(
            f"""
            SELECT
                b.course,
                COUNT(*) AS total,
                SUM(CASE WHEN b.category = 'SC' THEN 1 ELSE 0 END) AS sc_count,
                SUM(CASE WHEN b.category = 'ST' THEN 1 ELSE 0 END) AS st_count,
                SUM(CASE WHEN b.gender = 'Female' THEN 1 ELSE 0 END) AS female_count,
                SUM(CASE WHEN b.gender = 'Male' THEN 1 ELSE 0 END) AS male_count,
                COALESCE(SUM(b.scholarship_amount), 0) AS total_amount
            FROM beneficiaries b
            {where_sql}
            GROUP BY b.course
            ORDER BY total DESC, b.course ASC
            """,
            params,
        )
        records = cur.fetchall()

    headers = [
        "Course / Trade",
        "Total Beneficiaries",
        "SC Count",
        "ST Count",
        "Female Count",
        "Male Count",
        "Total Scholarship Amount (INR)",
    ]
    rows = [
        [
            r["course"],
            int(r["total"]),
            int(r["sc_count"]),
            int(r["st_count"]),
            int(r["female_count"]),
            int(r["male_count"]),
            f"{float(r['total_amount'] or 0):.2f}",
        ]
        for r in records
    ]

    timestamp = datetime.now().strftime("%Y%m%d_%H%M")
    filename = f"iti_connectx_course_summary_{timestamp}.csv"
    return _csv_response(rows, headers, filename)
