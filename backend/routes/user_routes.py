import pymysql
from flask import Blueprint, g, jsonify, request
from auth import ROLE_LABELS, hash_password, roles_required
from db import db_cursor
from validators import validate_user

user_bp = Blueprint("users", __name__)


def _serialize_user(row: dict) -> dict:
    out = dict(row)
    out.pop("password_hash", None)
    out["is_active"] = bool(out.get("is_active"))
    out["role_label"] = ROLE_LABELS.get(out["role"], out["role"])
    if out.get("last_login"):
        out["last_login"] = out["last_login"].isoformat()
    if out.get("created_at"):
        out["created_at"] = out["created_at"].isoformat()
    if out.get("updated_at"):
        out["updated_at"] = out["updated_at"].isoformat()
    return out


@user_bp.route("", methods=["GET"])
@roles_required("super_admin")
def list_users():
    search = (request.args.get("search") or "").strip()
    role = (request.args.get("role") or "").strip()

    clauses = []
    params = []

    if search:
        like = f"%{search}%"
        clauses.append("(u.full_name LIKE %s OR u.username LIKE %s OR u.email LIKE %s OR COALESCE(i.short_name,'') LIKE %s)")
        params.extend([like, like, like, like])

    if role in ROLE_LABELS:
        clauses.append("u.role = %s")
        params.append(role)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    with db_cursor() as cur:
        cur.execute(
            f"""
            SELECT
                u.id, u.full_name, u.username, u.email, u.role, u.iti_id,
                u.designation, u.is_active, u.last_login, u.created_at, u.updated_at,
                i.code AS iti_code, i.name AS iti_name, i.short_name AS iti_short_name
            FROM users u
            LEFT JOIN itis i ON i.id = u.iti_id
            {where_sql}
            ORDER BY
                FIELD(u.role, 'super_admin', 'district_officer', 'iti_admin'),
                u.full_name ASC
            """,
            params,
        )
        rows = [_serialize_user(r) for r in cur.fetchall()]

    return jsonify({"users": rows})


@user_bp.route("", methods=["POST"])
@roles_required("super_admin")
def create_user():
    payload = request.get_json(silent=True) or {}
    cleaned, errors = validate_user(payload, is_update=False)
    if errors:
        return jsonify({"error": "Validation failed. Please check the highlighted fields.", "details": errors}), 400

    pw_hash = hash_password(cleaned["password"])

    try:
        with db_cursor(commit=True) as cur:
            if cleaned.get("iti_id"):
                cur.execute("SELECT id FROM itis WHERE id = %s", (cleaned["iti_id"],))
                if not cur.fetchone():
                    return jsonify({"error": "Assigned ITI does not exist.", "details": {"iti_id": "Invalid ITI."}}), 400

            cur.execute(
                """
                INSERT INTO users (
                    full_name, username, email, password_hash, role,
                    iti_id, designation, is_active
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    cleaned["full_name"],
                    cleaned["username"],
                    cleaned["email"],
                    pw_hash,
                    cleaned["role"],
                    cleaned.get("iti_id"),
                    cleaned.get("designation"),
                    cleaned.get("is_active", 1),
                ),
            )
            new_id = cur.lastrowid
            cur.execute(
                """
                SELECT
                    u.id, u.full_name, u.username, u.email, u.role, u.iti_id,
                    u.designation, u.is_active, u.last_login, u.created_at,
                    i.code AS iti_code, i.name AS iti_name, i.short_name AS iti_short_name
                FROM users u
                LEFT JOIN itis i ON i.id = u.iti_id
                WHERE u.id = %s
                """,
                (new_id,),
            )
            created = _serialize_user(cur.fetchone())
    except pymysql.err.IntegrityError as exc:
        msg = str(exc)
        if "username" in msg:
            return jsonify({"error": "Username is already taken.", "details": {"username": "Username already exists."}}), 409
        if "email" in msg:
            return jsonify({"error": "Email address is already registered.", "details": {"email": "Email already exists."}}), 409
        return jsonify({"error": "Duplicate user account."}), 409

    return jsonify({"message": f"User account '{created['username']}' created successfully.", "user": created}), 201


@user_bp.route("/<int:user_id>", methods=["PUT", "PATCH"])
@roles_required("super_admin")
def update_user(user_id: int):
    payload = request.get_json(silent=True) or {}
    cleaned, errors = validate_user(payload, is_update=True)
    if errors:
        return jsonify({"error": "Validation failed. Please check the highlighted fields.", "details": errors}), 400
    if not cleaned:
        return jsonify({"error": "No fields provided to update."}), 400

    # Prevent Super Admin from accidentally locking themselves out
    if user_id == g.current_user["id"]:
        if "is_active" in cleaned and cleaned["is_active"] == 0:
            return jsonify({"error": "You cannot deactivate your own active account."}), 400
        if "role" in cleaned and cleaned["role"] != "super_admin":
            return jsonify({"error": "You cannot downgrade your own Super Administrator role."}), 400

    updates = {}
    for k, v in cleaned.items():
        if k == "password":
            updates["password_hash"] = hash_password(v)
        else:
            updates[k] = v

    set_clauses = [f"{col} = %s" for col in updates.keys()]
    values = list(updates.values()) + [user_id]

    try:
        with db_cursor(commit=True) as cur:
            cur.execute("SELECT id FROM users WHERE id = %s", (user_id,))
            if not cur.fetchone():
                return jsonify({"error": "User not found."}), 404

            if updates.get("iti_id"):
                cur.execute("SELECT id FROM itis WHERE id = %s", (updates["iti_id"],))
                if not cur.fetchone():
                    return jsonify({"error": "Assigned ITI does not exist."}), 400

            cur.execute(f"UPDATE users SET {', '.join(set_clauses)} WHERE id = %s", values)
            cur.execute(
                """
                SELECT
                    u.id, u.full_name, u.username, u.email, u.role, u.iti_id,
                    u.designation, u.is_active, u.last_login, u.created_at,
                    i.code AS iti_code, i.name AS iti_name, i.short_name AS iti_short_name
                FROM users u
                LEFT JOIN itis i ON i.id = u.iti_id
                WHERE u.id = %s
                """,
                (user_id,),
            )
            updated = _serialize_user(cur.fetchone())
    except pymysql.err.IntegrityError as exc:
        msg = str(exc)
        if "username" in msg:
            return jsonify({"error": "Username is already taken."}), 409
        if "email" in msg:
            return jsonify({"error": "Email address is already registered."}), 409
        return jsonify({"error": "Duplicate user account."}), 409

    return jsonify({"message": "User account updated successfully.", "user": updated})


@user_bp.route("/<int:user_id>", methods=["DELETE"])
@roles_required("super_admin")
def delete_user(user_id: int):
    if user_id == g.current_user["id"]:
        return jsonify({"error": "You cannot delete your own active account."}), 400

    with db_cursor(commit=True) as cur:
        cur.execute("SELECT id, username FROM users WHERE id = %s", (user_id,))
        target = cur.fetchone()
        if not target:
            return jsonify({"error": "User not found."}), 404
        cur.execute("DELETE FROM users WHERE id = %s", (user_id,))

    return jsonify({"message": f"User '{target['username']}' deleted successfully."})
