from datetime import date, datetime
from decimal import Decimal
import pymysql
from flask import Blueprint, g, jsonify, request
from audit import log_audit
from auth import auth_required
from db import db_cursor
from validators import (
    ALLOWED_CATEGORIES,
    ALLOWED_GENDERS,
    ALLOWED_STATUSES,
    STANDARD_COURSES,
    validate_beneficiary,
)

beneficiary_bp = Blueprint("beneficiaries", __name__)

REVIEW_ACTION_MAP = {
    "approve": ("Approved", "APPROVE_BENEFICIARY"),
    "disburse": ("Disbursed", "DISBURSE_BENEFICIARY"),
    "complete": ("Completed", "COMPLETE_BENEFICIARY"),
    "return_pending": ("Pending Verification", "RETURN_TO_PENDING"),
    "hold": ("Inactive", "HOLD_BENEFICIARY"),
    "activate": ("Active", "ACTIVATE_BENEFICIARY"),
}

SORTABLE_COLUMNS = {
    "student_id": "b.student_id",
    "name": "b.name",
    "iti_name": "i.short_name",
    "admission_number": "b.admission_number",
    "gender": "b.gender",
    "category": "b.category",
    "course": "b.course",
    "academic_year": "b.academic_year",
    "beneficiary_status": "b.beneficiary_status",
    "scholarship_amount": "b.scholarship_amount",
    "created_at": "b.created_at",
}


def _serialize_beneficiary(row: dict) -> dict:
    out = dict(row)
    for k, v in out.items():
        if isinstance(v, Decimal):
            out[k] = float(v)
        elif isinstance(v, (datetime, date)):
            out[k] = v.isoformat()
    return out


def _build_filters(user: dict, args):
    """Build WHERE clause and parameter list enforcing strict ITI isolation."""
    clauses = []
    params = []

    if user["role"] == "iti_admin":
        clauses.append("b.iti_id = %s")
        params.append(user["iti_id"])
    else:
        iti_id = args.get("iti_id")
        if iti_id and iti_id != "all":
            try:
                clauses.append("b.iti_id = %s")
                params.append(int(iti_id))
            except ValueError:
                pass

    search = (args.get("search") or "").strip()
    if search:
        like = f"%{search}%"
        clauses.append(
            "(b.student_id LIKE %s OR b.name LIKE %s OR b.admission_number LIKE %s "
            "OR b.course LIKE %s OR i.short_name LIKE %s OR b.phone LIKE %s)"
        )
        params.extend([like, like, like, like, like, like])

    category = (args.get("category") or "").strip()
    if category in ALLOWED_CATEGORIES:
        clauses.append("b.category = %s")
        params.append(category)

    gender = (args.get("gender") or "").strip()
    if gender in ALLOWED_GENDERS:
        clauses.append("b.gender = %s")
        params.append(gender)

    course = (args.get("course") or "").strip()
    if course and course != "all":
        clauses.append("b.course = %s")
        params.append(course)

    academic_year = (args.get("academic_year") or "").strip()
    if academic_year and academic_year != "all":
        clauses.append("b.academic_year = %s")
        params.append(academic_year)

    status = (args.get("status") or args.get("beneficiary_status") or "").strip()
    if status in ALLOWED_STATUSES:
        clauses.append("b.beneficiary_status = %s")
        params.append(status)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    return where_sql, params


@beneficiary_bp.route("/meta", methods=["GET"])
@auth_required
def get_meta():
    """Return dropdown metadata computed dynamically from DB + standard lists."""
    user = g.current_user
    with db_cursor() as cur:
        if user["role"] == "iti_admin":
            cur.execute(
                "SELECT id, code, name, short_name FROM itis WHERE id = %s ORDER BY short_name",
                (user["iti_id"],),
            )
            itis = cur.fetchall()
            cur.execute(
                "SELECT DISTINCT course FROM beneficiaries WHERE iti_id = %s ORDER BY course",
                (user["iti_id"],),
            )
            db_courses = [r["course"] for r in cur.fetchall()]
            cur.execute(
                "SELECT DISTINCT academic_year FROM beneficiaries WHERE iti_id = %s ORDER BY academic_year DESC",
                (user["iti_id"],),
            )
            db_years = [r["academic_year"] for r in cur.fetchall()]
        else:
            cur.execute("SELECT id, code, name, short_name FROM itis WHERE is_active = 1 ORDER BY short_name")
            itis = cur.fetchall()
            cur.execute("SELECT DISTINCT course FROM beneficiaries ORDER BY course")
            db_courses = [r["course"] for r in cur.fetchall()]
            cur.execute("SELECT DISTINCT academic_year FROM beneficiaries ORDER BY academic_year DESC")
            db_years = [r["academic_year"] for r in cur.fetchall()]

    courses = sorted(set(STANDARD_COURSES + db_courses))
    years = sorted(set(["2026-27", "2025-26", "2024-25"] + db_years), reverse=True)

    return jsonify(
        {
            "itis": itis,
            "courses": courses,
            "academic_years": years,
            "categories": list(ALLOWED_CATEGORIES),
            "genders": list(ALLOWED_GENDERS),
            "statuses": list(ALLOWED_STATUSES),
        }
    )


@beneficiary_bp.route("", methods=["GET"])
@auth_required
def list_beneficiaries():
    user = g.current_user
    where_sql, params = _build_filters(user, request.args)

    sort_by = request.args.get("sort_by", "created_at")
    sort_col = SORTABLE_COLUMNS.get(sort_by, "b.created_at")
    sort_dir = "ASC" if request.args.get("sort_dir", "desc").lower() == "asc" else "DESC"

    try:
        page = max(1, int(request.args.get("page", 1)))
    except ValueError:
        page = 1
    try:
        page_size = min(100, max(5, int(request.args.get("page_size", 10))))
    except ValueError:
        page_size = 10
    offset = (page - 1) * page_size

    with db_cursor() as cur:
        cur.execute(
            f"""
            SELECT COUNT(*) AS total
            FROM beneficiaries b
            INNER JOIN itis i ON i.id = b.iti_id
            {where_sql}
            """,
            params,
        )
        total = cur.fetchone()["total"]

        cur.execute(
            f"""
            SELECT
                b.*,
                i.code AS iti_code,
                i.name AS iti_name,
                i.short_name AS iti_short_name,
                u.full_name AS created_by_name,
                rv.full_name AS reviewed_by_name
            FROM beneficiaries b
            INNER JOIN itis i ON i.id = b.iti_id
            LEFT JOIN users u ON u.id = b.created_by
            LEFT JOIN users rv ON rv.id = b.reviewed_by
            {where_sql}
            ORDER BY {sort_col} {sort_dir}, b.id DESC
            LIMIT %s OFFSET %s
            """,
            params + [page_size, offset],
        )
        rows = [_serialize_beneficiary(r) for r in cur.fetchall()]

    total_pages = max(1, (total + page_size - 1) // page_size)
    return jsonify(
        {
            "items": rows,
            "pagination": {
                "page": page,
                "page_size": page_size,
                "total": total,
                "total_pages": total_pages,
            },
        }
    )


@beneficiary_bp.route("/<int:beneficiary_id>", methods=["GET"])
@auth_required
def get_beneficiary(beneficiary_id: int):
    user = g.current_user
    with db_cursor() as cur:
        cur.execute(
            """
            SELECT
                b.*,
                i.code AS iti_code,
                i.name AS iti_name,
                i.short_name AS iti_short_name,
                u.full_name AS created_by_name,
                rv.full_name AS reviewed_by_name
            FROM beneficiaries b
            INNER JOIN itis i ON i.id = b.iti_id
            LEFT JOIN users u ON u.id = b.created_by
            LEFT JOIN users rv ON rv.id = b.reviewed_by
            WHERE b.id = %s
            """,
            (beneficiary_id,),
        )
        row = cur.fetchone()

    if not row:
        return jsonify({"error": "Beneficiary record not found."}), 404

    if user["role"] == "iti_admin" and row["iti_id"] != user["iti_id"]:
        return jsonify({"error": "Access denied. You can only view records belonging to your ITI."}), 403

    return jsonify({"beneficiary": _serialize_beneficiary(row)})


@beneficiary_bp.route("/next-id", methods=["GET"])
@auth_required
def suggest_next_id():
    """Suggest a unique Student ID for convenience in registration form."""
    user = g.current_user
    raw_iti = request.args.get("iti_id")
    if user["role"] == "iti_admin":
        iti_id = user["iti_id"]
    else:
        try:
            iti_id = int(raw_iti)
        except (TypeError, ValueError):
            return jsonify({"error": "Valid iti_id is required."}), 400

    with db_cursor() as cur:
        cur.execute("SELECT code FROM itis WHERE id = %s", (iti_id,))
        iti = cur.fetchone()
        if not iti:
            return jsonify({"error": "ITI not found."}), 404
        short_code = iti["code"].replace("ITI-", "")
        year = datetime.now().year
        cur.execute("SELECT COUNT(*) AS cnt FROM beneficiaries WHERE iti_id = %s", (iti_id,))
        count = cur.fetchone()["cnt"]
        candidate = f"ICX-{short_code}-{year}-{count + 1:03d}"
        cur.execute("SELECT id FROM beneficiaries WHERE student_id = %s", (candidate,))
        while cur.fetchone():
            count += 1
            candidate = f"ICX-{short_code}-{year}-{count + 1:03d}"
            cur.execute("SELECT id FROM beneficiaries WHERE student_id = %s", (candidate,))

    return jsonify({"student_id": candidate})


@beneficiary_bp.route("", methods=["POST"])
@auth_required
def create_beneficiary():
    user = g.current_user
    if user["role"] not in ("iti_admin", "super_admin", "district_officer"):
        return jsonify({"error": "Access denied."}), 403

    # District officers are view/analytics/report focused, keep write permission to ITI Admin & Super Admin
    if user["role"] == "district_officer":
        return (
            jsonify(
                {
                    "error": "District Skill Training Officers have read-only access to student records. Ask the respective ITI Admin or Super Admin to add records."
                }
            ),
            403,
        )

    payload = request.get_json(silent=True) or {}

    # Enforce strict ITI isolation for ITI Admins regardless of payload
    if user["role"] == "iti_admin":
        payload["iti_id"] = user["iti_id"]

    cleaned, errors = validate_beneficiary(payload, is_update=False)
    if errors:
        return jsonify({"error": "Validation failed. Please check the highlighted fields.", "details": errors}), 400

    try:
        with db_cursor(commit=True) as cur:
            cur.execute("SELECT id FROM itis WHERE id = %s", (cleaned["iti_id"],))
            if not cur.fetchone():
                return jsonify({"error": "Selected ITI does not exist."}), 400

            cur.execute(
                """
                INSERT INTO beneficiaries (
                    student_id, name, iti_id, admission_number, gender, category,
                    course, academic_year, beneficiary_status, date_of_birth,
                    phone, email, guardian_name, scheme_name, scholarship_amount,
                    remarks, created_by
                ) VALUES (
                    %s, %s, %s, %s, %s, %s,
                    %s, %s, %s, %s,
                    %s, %s, %s, %s, %s,
                    %s, %s
                )
                """,
                (
                    cleaned["student_id"],
                    cleaned["name"],
                    cleaned["iti_id"],
                    cleaned["admission_number"],
                    cleaned["gender"],
                    cleaned["category"],
                    cleaned["course"],
                    cleaned["academic_year"],
                    cleaned["beneficiary_status"],
                    cleaned.get("date_of_birth"),
                    cleaned.get("phone"),
                    cleaned.get("email"),
                    cleaned.get("guardian_name"),
                    cleaned.get("scheme_name", "Post-Matric SC/ST Scholarship & Stipend"),
                    cleaned.get("scholarship_amount", 12000.0),
                    cleaned.get("remarks"),
                    user["id"],
                ),
            )
            new_id = cur.lastrowid

            cur.execute(
                """
                SELECT b.*, i.code AS iti_code, i.name AS iti_name, i.short_name AS iti_short_name
                FROM beneficiaries b
                INNER JOIN itis i ON i.id = b.iti_id
                WHERE b.id = %s
                """,
                (new_id,),
            )
            created = _serialize_beneficiary(cur.fetchone())
            log_audit(
                user,
                "CREATE_BENEFICIARY",
                "beneficiary",
                f"Registered {created['name']} ({created['student_id']}) in {created['iti_short_name']} [{created['category']} · {created['course']}]",
                entity_id=new_id,
                iti_id=created["iti_id"],
                cursor=cur,
            )
    except pymysql.err.IntegrityError as exc:
        msg = str(exc)
        if "student_id" in msg:
            return jsonify({"error": "A student with this Student ID already exists.", "details": {"student_id": "Student ID already exists."}}), 409
        if "admission_number" in msg:
            return jsonify({"error": "A student with this Admission Number already exists.", "details": {"admission_number": "Admission number already exists."}}), 409
        return jsonify({"error": "Duplicate or invalid database entry."}), 409

    return jsonify({"message": "Beneficiary registered successfully.", "beneficiary": created}), 201


@beneficiary_bp.route("/<int:beneficiary_id>", methods=["PUT", "PATCH"])
@auth_required
def update_beneficiary(beneficiary_id: int):
    user = g.current_user
    if user["role"] == "district_officer":
        return jsonify({"error": "District Skill Training Officers have read-only access to student records."}), 403

    with db_cursor() as cur:
        cur.execute("SELECT id, iti_id FROM beneficiaries WHERE id = %s", (beneficiary_id,))
        existing = cur.fetchone()

    if not existing:
        return jsonify({"error": "Beneficiary record not found."}), 404

    if user["role"] == "iti_admin" and existing["iti_id"] != user["iti_id"]:
        return jsonify({"error": "Access denied. You can only modify records belonging to your ITI."}), 403

    payload = request.get_json(silent=True) or {}
    if user["role"] == "iti_admin":
        payload["iti_id"] = user["iti_id"]

    cleaned, errors = validate_beneficiary(payload, is_update=True)
    if errors:
        return jsonify({"error": "Validation failed. Please check the highlighted fields.", "details": errors}), 400
    if not cleaned:
        return jsonify({"error": "No fields provided to update."}), 400

    set_clauses = [f"{col} = %s" for col in cleaned.keys()]
    values = list(cleaned.values()) + [beneficiary_id]

    try:
        with db_cursor(commit=True) as cur:
            if "iti_id" in cleaned:
                cur.execute("SELECT id FROM itis WHERE id = %s", (cleaned["iti_id"],))
                if not cur.fetchone():
                    return jsonify({"error": "Selected ITI does not exist."}), 400

            cur.execute(
                f"UPDATE beneficiaries SET {', '.join(set_clauses)} WHERE id = %s",
                values,
            )
            cur.execute(
                """
                SELECT b.*, i.code AS iti_code, i.name AS iti_name, i.short_name AS iti_short_name
                FROM beneficiaries b
                INNER JOIN itis i ON i.id = b.iti_id
                WHERE b.id = %s
                """,
                (beneficiary_id,),
            )
            updated = _serialize_beneficiary(cur.fetchone())
    except pymysql.err.IntegrityError as exc:
        msg = str(exc)
        if "student_id" in msg:
            return jsonify({"error": "Another student already uses this Student ID.", "details": {"student_id": "Student ID already exists."}}), 409
        if "admission_number" in msg:
            return jsonify({"error": "Another student already uses this Admission Number.", "details": {"admission_number": "Admission number already exists."}}), 409
        return jsonify({"error": "Duplicate or invalid database entry."}), 409

    return jsonify({"message": "Beneficiary record updated successfully.", "beneficiary": updated})


@beneficiary_bp.route("/<int:beneficiary_id>", methods=["DELETE"])
@auth_required
def delete_beneficiary(beneficiary_id: int):
    user = g.current_user
    if user["role"] == "district_officer":
        return jsonify({"error": "District Skill Training Officers have read-only access to student records."}), 403

    with db_cursor(commit=True) as cur:
        cur.execute("SELECT id, iti_id, name, student_id FROM beneficiaries WHERE id = %s", (beneficiary_id,))
        existing = cur.fetchone()
        if not existing:
            return jsonify({"error": "Beneficiary record not found."}), 404

        if user["role"] == "iti_admin" and existing["iti_id"] != user["iti_id"]:
            return jsonify({"error": "Access denied. You can only delete records belonging to your ITI."}), 403

        cur.execute("DELETE FROM beneficiaries WHERE id = %s", (beneficiary_id,))
        log_audit(
            user,
            "DELETE_BENEFICIARY",
            "beneficiary",
            f"Deleted beneficiary {existing['name']} ({existing['student_id']})",
            entity_id=beneficiary_id,
            iti_id=existing["iti_id"],
            cursor=cur,
        )

    return jsonify(
        {
            "message": f"Beneficiary {existing['name']} ({existing['student_id']}) deleted successfully."
        }
    )


@beneficiary_bp.route("/<int:beneficiary_id>/review", methods=["POST"])
@auth_required
def review_beneficiary(beneficiary_id: int):
    """Resolve a pending/active beneficiary request (Approve, Disburse, Hold, Return, Complete)."""
    user = g.current_user
    payload = request.get_json(silent=True) or {}
    action = (payload.get("action") or "").strip().lower()
    remarks = (payload.get("remarks") or "").strip()
    dbt_ref = (payload.get("dbt_reference") or "").strip().upper()

    if action not in REVIEW_ACTION_MAP:
        return (
            jsonify(
                {
                    "error": f"Invalid review action. Allowed: {', '.join(REVIEW_ACTION_MAP.keys())}."
                }
            ),
            400,
        )

    # ITI Admins can verify/return/hold own ITI students; District Officers & Super Admins can also Disburse DBT
    if user["role"] == "iti_admin" and action == "disburse":
        return (
            jsonify(
                {
                    "error": "Final DBT disbursement must be approved by a District Skill Training Officer or Super Administrator."
                }
            ),
            403,
        )

    if action == "hold" and len(remarks) < 4:
        return jsonify({"error": "Please enter a brief reason before placing a request on hold."}), 400

    new_status, audit_action = REVIEW_ACTION_MAP[action]

    with db_cursor(commit=True) as cur:
        cur.execute(
            """
            SELECT b.id, b.student_id, b.name, b.iti_id, b.beneficiary_status, b.remarks, b.dbt_reference,
                   i.short_name AS iti_short_name
            FROM beneficiaries b
            INNER JOIN itis i ON i.id = b.iti_id
            WHERE b.id = %s
            """,
            (beneficiary_id,),
        )
        existing = cur.fetchone()
        if not existing:
            return jsonify({"error": "Beneficiary record not found."}), 404

        if user["role"] == "iti_admin" and existing["iti_id"] != user["iti_id"]:
            return (
                jsonify({"error": "Access denied. You can only review records belonging to your ITI."}),
                403,
            )

        final_dbt = existing["dbt_reference"]
        if action == "disburse":
            final_dbt = dbt_ref or existing["dbt_reference"] or f"DBT-{datetime.now().strftime('%Y%m%d')}-{beneficiary_id:04d}"

        default_remarks = {
            "approve": f"Verified and approved by {user['full_name']}.",
            "disburse": f"Scholarship disbursed via DBT Ref: {final_dbt}.",
            "complete": f"Training and benefit cycle marked completed by {user['full_name']}.",
            "return_pending": f"Returned to pending verification queue by {user['full_name']}.",
            "hold": remarks,
            "activate": f"Activated by {user['full_name']}.",
        }
        final_remarks = remarks or default_remarks[action]

        cur.execute(
            """
            UPDATE beneficiaries
            SET beneficiary_status = %s,
                remarks = %s,
                dbt_reference = %s,
                reviewed_by = %s,
                reviewed_at = NOW()
            WHERE id = %s
            """,
            (new_status, final_remarks, final_dbt, user["id"], beneficiary_id),
        )

        log_audit(
            user,
            audit_action,
            "beneficiary",
            f"{existing['name']} ({existing['student_id']}) moved {existing['beneficiary_status']} → {new_status}"
            + (f" · DBT {final_dbt}" if action == "disburse" else "")
            + (f" · Note: {remarks[:80]}" if remarks else ""),
            entity_id=beneficiary_id,
            iti_id=existing["iti_id"],
            cursor=cur,
        )

        cur.execute(
            """
            SELECT b.*, i.code AS iti_code, i.name AS iti_name, i.short_name AS iti_short_name,
                   u.full_name AS created_by_name, rv.full_name AS reviewed_by_name
            FROM beneficiaries b
            INNER JOIN itis i ON i.id = b.iti_id
            LEFT JOIN users u ON u.id = b.created_by
            LEFT JOIN users rv ON rv.id = b.reviewed_by
            WHERE b.id = %s
            """,
            (beneficiary_id,),
        )
        updated = _serialize_beneficiary(cur.fetchone())

    return jsonify(
        {
            "message": f"{updated['name']} ({updated['student_id']}) updated to '{new_status}'.",
            "beneficiary": updated,
        }
    )


@beneficiary_bp.route("/bulk-review", methods=["POST"])
@auth_required
def bulk_review_beneficiaries():
    """Approve or disburse multiple selected beneficiary requests in one atomic action."""
    user = g.current_user
    payload = request.get_json(silent=True) or {}
    raw_ids = payload.get("ids") or []
    action = (payload.get("action") or "approve").strip().lower()
    remarks = (payload.get("remarks") or "").strip()

    if action not in ("approve", "disburse", "return_pending"):
        return jsonify({"error": "Bulk action must be approve, disburse, or return_pending."}), 400
    if user["role"] == "iti_admin" and action == "disburse":
        return jsonify({"error": "Only District Officers or Super Admins can perform bulk DBT disbursement."}), 403
    if not isinstance(raw_ids, list) or len(raw_ids) == 0:
        return jsonify({"error": "Select at least one beneficiary request."}), 400

    try:
        ids = list({int(x) for x in raw_ids})
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid beneficiary ID list."}), 400

    new_status, audit_action = REVIEW_ACTION_MAP[action]
    placeholders = ", ".join(["%s"] * len(ids))

    with db_cursor(commit=True) as cur:
        cur.execute(
            f"SELECT id, student_id, name, iti_id, dbt_reference FROM beneficiaries WHERE id IN ({placeholders})",
            ids,
        )
        rows = cur.fetchall()
        if not rows:
            return jsonify({"error": "No matching records found."}), 404

        if user["role"] == "iti_admin":
            unauthorized = [r for r in rows if r["iti_id"] != user["iti_id"]]
            if unauthorized:
                return jsonify({"error": "Access denied for one or more selected records outside your ITI."}), 403

        updated_count = 0
        for row in rows:
            dbt_ref = row["dbt_reference"]
            if action == "disburse" and not dbt_ref:
                dbt_ref = f"DBT-{datetime.now().strftime('%Y%m%d')}-{row['id']:04d}"
            note = remarks or (
                f"Batch disbursed via DBT Ref: {dbt_ref}."
                if action == "disburse"
                else f"Batch {new_status.lower()} by {user['full_name']}."
            )
            cur.execute(
                """
                UPDATE beneficiaries
                SET beneficiary_status = %s,
                    remarks = %s,
                    dbt_reference = %s,
                    reviewed_by = %s,
                    reviewed_at = NOW()
                WHERE id = %s
                """,
                (new_status, note, dbt_ref, user["id"], row["id"]),
            )
            updated_count += 1

        log_audit(
            user,
            f"BULK_{audit_action}",
            "beneficiary",
            f"Batch updated {updated_count} request(s) to '{new_status}'",
            iti_id=user["iti_id"] if user["role"] == "iti_admin" else None,
            cursor=cur,
        )

    return jsonify(
        {
            "message": f"Successfully updated {updated_count} beneficiary request(s) to '{new_status}'.",
            "updated_count": updated_count,
        }
    )
