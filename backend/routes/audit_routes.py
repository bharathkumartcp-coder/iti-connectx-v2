from datetime import date, datetime
from flask import Blueprint, g, jsonify, request
from auth import ROLE_LABELS, auth_required
from db import db_cursor

audit_bp = Blueprint("audit", __name__)


def _serialize_log(row: dict) -> dict:
    out = dict(row)
    out["actor_role_label"] = ROLE_LABELS.get(out["actor_role"], out["actor_role"].title())
    if isinstance(out.get("created_at"), (datetime, date)):
        out["created_at"] = out["created_at"].isoformat()
    return out


@audit_bp.route("", methods=["GET"])
@auth_required
def list_audit_logs():
    user = g.current_user
    action = (request.args.get("action") or "").strip()
    search = (request.args.get("search") or "").strip()
    try:
        limit = min(150, max(10, int(request.args.get("limit", 50))))
    except ValueError:
        limit = 50

    clauses = []
    params = []

    if user["role"] == "iti_admin":
        clauses.append("(a.iti_id = %s OR a.user_id = %s)")
        params.extend([user["iti_id"], user["id"]])

    if action and action != "all":
        clauses.append("a.action = %s")
        params.append(action)

    if search:
        like = f"%{search}%"
        clauses.append("(a.actor_name LIKE %s OR a.summary LIKE %s OR a.action LIKE %s)")
        params.extend([like, like, like])

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    with db_cursor() as cur:
        cur.execute(
            f"""
            SELECT
                a.*,
                i.short_name AS iti_short_name
            FROM audit_logs a
            LEFT JOIN itis i ON i.id = a.iti_id
            {where_sql}
            ORDER BY a.created_at DESC, a.id DESC
            LIMIT %s
            """,
            params + [limit],
        )
        logs = [_serialize_log(r) for r in cur.fetchall()]

    return jsonify({"logs": logs})


@audit_bp.route("/notifications", methods=["GET"])
@auth_required
def get_notifications():
    """Live notification summary: pending counts, ready-to-disburse counts, and recent activity."""
    user = g.current_user
    is_iti = user["role"] == "iti_admin"

    with db_cursor() as cur:
        if is_iti:
            cur.execute(
                """
                SELECT
                    SUM(CASE WHEN beneficiary_status = 'Pending Verification' THEN 1 ELSE 0 END) AS pending_count,
                    SUM(CASE WHEN beneficiary_status = 'Approved' THEN 1 ELSE 0 END) AS approved_count,
                    SUM(CASE WHEN beneficiary_status = 'Inactive' THEN 1 ELSE 0 END) AS hold_count
                FROM beneficiaries
                WHERE iti_id = %s
                """,
                (user["iti_id"],),
            )
        else:
            cur.execute(
                """
                SELECT
                    SUM(CASE WHEN beneficiary_status = 'Pending Verification' THEN 1 ELSE 0 END) AS pending_count,
                    SUM(CASE WHEN beneficiary_status = 'Approved' THEN 1 ELSE 0 END) AS approved_count,
                    SUM(CASE WHEN beneficiary_status = 'Inactive' THEN 1 ELSE 0 END) AS hold_count
                FROM beneficiaries
                """
            )
        counts = cur.fetchone() or {}

        if is_iti:
            cur.execute(
                """
                SELECT a.*, i.short_name AS iti_short_name
                FROM audit_logs a
                LEFT JOIN itis i ON i.id = a.iti_id
                WHERE a.iti_id = %s OR a.user_id = %s
                ORDER BY a.created_at DESC, a.id DESC
                LIMIT 6
                """,
                (user["iti_id"], user["id"]),
            )
        else:
            cur.execute(
                """
                SELECT a.*, i.short_name AS iti_short_name
                FROM audit_logs a
                LEFT JOIN itis i ON i.id = a.iti_id
                ORDER BY a.created_at DESC, a.id DESC
                LIMIT 6
                """
            )
        recent_activity = [_serialize_log(r) for r in cur.fetchall()]

        if is_iti:
            cur.execute(
                """
                SELECT b.id, b.student_id, b.name, b.category, b.course, b.scholarship_amount, i.short_name AS iti_short_name
                FROM beneficiaries b
                INNER JOIN itis i ON i.id = b.iti_id
                WHERE b.iti_id = %s AND b.beneficiary_status = 'Pending Verification'
                ORDER BY b.created_at DESC, b.id DESC
                LIMIT 5
                """,
                (user["iti_id"],),
            )
        else:
            cur.execute(
                """
                SELECT b.id, b.student_id, b.name, b.category, b.course, b.scholarship_amount, i.short_name AS iti_short_name
                FROM beneficiaries b
                INNER JOIN itis i ON i.id = b.iti_id
                WHERE b.beneficiary_status = 'Pending Verification'
                ORDER BY b.created_at DESC, b.id DESC
                LIMIT 5
                """
            )
        pending_preview = [
            {**r, "scholarship_amount": float(r["scholarship_amount"] or 0)}
            for r in cur.fetchall()
        ]

    return jsonify(
        {
            "pending_count": int(counts.get("pending_count") or 0),
            "approved_count": int(counts.get("approved_count") or 0),
            "hold_count": int(counts.get("hold_count") or 0),
            "pending_preview": pending_preview,
            "recent_activity": recent_activity,
        }
    )
