from decimal import Decimal
import pymysql
from flask import Blueprint, g, jsonify, request
from auth import auth_required, roles_required
from db import db_cursor
from validators import validate_iti

iti_bp = Blueprint("itis", __name__)


def _serialize_iti(row: dict) -> dict:
    out = dict(row)
    out["is_active"] = bool(out.get("is_active"))
    for key in ("beneficiary_count", "sc_count", "st_count", "user_count", "capacity"):
        if key in out:
            out[key] = int(out[key] or 0)
    if "total_scholarship" in out and isinstance(out["total_scholarship"], Decimal):
        out["total_scholarship"] = float(out["total_scholarship"])
    if out.get("created_at"):
        out["created_at"] = out["created_at"].isoformat()
    if out.get("updated_at"):
        out["updated_at"] = out["updated_at"].isoformat()
    return out


@iti_bp.route("", methods=["GET"])
@auth_required
def list_itis():
    user = g.current_user
    with db_cursor() as cur:
        where_sql = "WHERE i.id = %s" if user["role"] == "iti_admin" else ""
        params = [user["iti_id"]] if user["role"] == "iti_admin" else []
        cur.execute(
            f"""
            SELECT
                i.*,
                COUNT(DISTINCT b.id) AS beneficiary_count,
                SUM(CASE WHEN b.category = 'SC' THEN 1 ELSE 0 END) AS sc_count,
                SUM(CASE WHEN b.category = 'ST' THEN 1 ELSE 0 END) AS st_count,
                COALESCE((SELECT SUM(b2.scholarship_amount) FROM beneficiaries b2 WHERE b2.iti_id = i.id), 0) AS total_scholarship,
                (SELECT COUNT(*) FROM users u WHERE u.iti_id = i.id) AS user_count
            FROM itis i
            LEFT JOIN beneficiaries b ON b.iti_id = i.id
            {where_sql}
            GROUP BY i.id
            ORDER BY i.short_name ASC
            """,
            params,
        )
        rows = [_serialize_iti(r) for r in cur.fetchall()]

    return jsonify({"itis": rows})


@iti_bp.route("/<int:iti_id>", methods=["GET"])
@auth_required
def get_iti(iti_id: int):
    user = g.current_user
    if user["role"] == "iti_admin" and user["iti_id"] != iti_id:
        return jsonify({"error": "Access denied."}), 403

    with db_cursor() as cur:
        cur.execute(
            """
            SELECT
                i.*,
                (SELECT COUNT(*) FROM beneficiaries b WHERE b.iti_id = i.id) AS beneficiary_count,
                (SELECT COUNT(*) FROM beneficiaries b WHERE b.iti_id = i.id AND b.category = 'SC') AS sc_count,
                (SELECT COUNT(*) FROM beneficiaries b WHERE b.iti_id = i.id AND b.category = 'ST') AS st_count,
                (SELECT COUNT(*) FROM users u WHERE u.iti_id = i.id) AS user_count
            FROM itis i
            WHERE i.id = %s
            """,
            (iti_id,),
        )
        row = cur.fetchone()
    if not row:
        return jsonify({"error": "ITI not found."}), 404
    return jsonify({"iti": _serialize_iti(row)})


@iti_bp.route("", methods=["POST"])
@roles_required("super_admin")
def create_iti():
    payload = request.get_json(silent=True) or {}
    cleaned, errors = validate_iti(payload, is_update=False)
    if errors:
        return jsonify({"error": "Validation failed. Please check the highlighted fields.", "details": errors}), 400

    try:
        with db_cursor(commit=True) as cur:
            cur.execute(
                """
                INSERT INTO itis (
                    code, name, short_name, district, address,
                    contact_email, contact_phone, principal_name, capacity, is_active
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    cleaned["code"],
                    cleaned["name"],
                    cleaned["short_name"],
                    cleaned.get("district", "Kanyakumari"),
                    cleaned.get("address"),
                    cleaned.get("contact_email"),
                    cleaned.get("contact_phone"),
                    cleaned.get("principal_name"),
                    cleaned.get("capacity", 150),
                    cleaned.get("is_active", 1),
                ),
            )
            new_id = cur.lastrowid
            cur.execute("SELECT * FROM itis WHERE id = %s", (new_id,))
            created = _serialize_iti(cur.fetchone())
    except pymysql.err.IntegrityError as exc:
        msg = str(exc)
        if "code" in msg:
            return jsonify({"error": "An ITI with this code already exists.", "details": {"code": "Code already in use."}}), 409
        if "short_name" in msg:
            return jsonify({"error": "An ITI with this short name already exists.", "details": {"short_name": "Short name already in use."}}), 409
        return jsonify({"error": "Duplicate ITI entry."}), 409

    return jsonify({"message": f"ITI '{created['name']}' created successfully.", "iti": created}), 201


@iti_bp.route("/<int:iti_id>", methods=["PUT", "PATCH"])
@roles_required("super_admin")
def update_iti(iti_id: int):
    payload = request.get_json(silent=True) or {}
    cleaned, errors = validate_iti(payload, is_update=True)
    if errors:
        return jsonify({"error": "Validation failed. Please check the highlighted fields.", "details": errors}), 400
    if not cleaned:
        return jsonify({"error": "No fields provided to update."}), 400

    set_clauses = [f"{col} = %s" for col in cleaned.keys()]
    values = list(cleaned.values()) + [iti_id]

    try:
        with db_cursor(commit=True) as cur:
            cur.execute("SELECT id FROM itis WHERE id = %s", (iti_id,))
            if not cur.fetchone():
                return jsonify({"error": "ITI not found."}), 404
            cur.execute(f"UPDATE itis SET {', '.join(set_clauses)} WHERE id = %s", values)
            cur.execute("SELECT * FROM itis WHERE id = %s", (iti_id,))
            updated = _serialize_iti(cur.fetchone())
    except pymysql.err.IntegrityError as exc:
        msg = str(exc)
        if "code" in msg:
            return jsonify({"error": "Another ITI already uses this code."}), 409
        if "short_name" in msg:
            return jsonify({"error": "Another ITI already uses this short name."}), 409
        return jsonify({"error": "Duplicate ITI entry."}), 409

    return jsonify({"message": "ITI updated successfully.", "iti": updated})


@iti_bp.route("/<int:iti_id>", methods=["DELETE"])
@roles_required("super_admin")
def delete_iti(iti_id: int):
    with db_cursor(commit=True) as cur:
        cur.execute("SELECT id, name FROM itis WHERE id = %s", (iti_id,))
        iti = cur.fetchone()
        if not iti:
            return jsonify({"error": "ITI not found."}), 404

        cur.execute("SELECT COUNT(*) AS cnt FROM beneficiaries WHERE iti_id = %s", (iti_id,))
        b_count = cur.fetchone()["cnt"]
        if b_count > 0:
            return (
                jsonify(
                    {
                        "error": f"Cannot delete '{iti['name']}' because {b_count} beneficiary record(s) are linked to it. Deactivate the ITI instead."
                    }
                ),
                409,
            )

        cur.execute("DELETE FROM itis WHERE id = %s", (iti_id,))

    return jsonify({"message": f"ITI '{iti['name']}' deleted successfully."})
