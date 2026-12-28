import pymysql
from flask import Blueprint, g, jsonify, request
from audit import log_audit
from auth import (
    ROLE_LABELS,
    auth_required,
    create_access_token,
    fetch_user_profile,
    hash_password,
    verify_password,
)
from db import db_cursor
from validators import EMAIL_RE, USERNAME_RE

auth_bp = Blueprint("auth", __name__)

SELF_REGISTER_ROLES = ("iti_admin", "district_officer")


@auth_bp.route("/public-itis", methods=["GET"])
def list_public_itis():
    """Return active ITIs (id, code, short_name, name) for the signup form dropdown."""
    with db_cursor() as cur:
        cur.execute(
            """
            SELECT id, code, short_name, name
            FROM itis
            WHERE is_active = 1
            ORDER BY short_name ASC
            """
        )
        itis = cur.fetchall()
    return jsonify({"itis": itis})


@auth_bp.route("/register", methods=["POST"])
def register():
    """Allow new ITI Admins or District Officers to create an account and then sign in."""
    data = request.get_json(silent=True) or {}
    full_name = (data.get("full_name") or "").strip()
    username = (data.get("username") or "").strip().lower()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    confirm_password = data.get("confirm_password")
    role = (data.get("role") or "iti_admin").strip()
    designation = (data.get("designation") or "").strip() or None
    raw_iti_id = data.get("iti_id")

    errors = {}
    if len(full_name) < 2 or len(full_name) > 120:
        errors["full_name"] = "Full name must be between 2 and 120 characters."
    if not USERNAME_RE.match(username):
        errors["username"] = "Username must be 3–50 characters (letters, digits, _, ., -)."
    if not EMAIL_RE.match(email):
        errors["email"] = "Please enter a valid email address."
    if len(password) < 6:
        errors["password"] = "Password must be at least 6 characters long."
    if confirm_password is not None and password != confirm_password:
        errors["confirm_password"] = "Passwords do not match."
    if role not in SELF_REGISTER_ROLES:
        errors["role"] = "Please select either ITI Administrator or District Skill Training Officer."

    iti_id = None
    if role == "iti_admin":
        try:
            iti_id = int(raw_iti_id)
            if iti_id <= 0:
                raise ValueError()
        except (TypeError, ValueError):
            errors["iti_id"] = "Please select your Industrial Training Institute."

    if errors:
        return (
            jsonify(
                {
                    "error": "Please fix the highlighted fields to create your account.",
                    "details": errors,
                }
            ),
            400,
        )

    pw_hash = hash_password(password)
    if not designation:
        designation = (
            "District Skill Training Officer"
            if role == "district_officer"
            else "ITI Administrator"
        )

    try:
        with db_cursor(commit=True) as cur:
            if iti_id is not None:
                cur.execute(
                    "SELECT id FROM itis WHERE id = %s AND is_active = 1",
                    (iti_id,),
                )
                if not cur.fetchone():
                    return (
                        jsonify(
                            {
                                "error": "Selected ITI is invalid or inactive.",
                                "details": {"iti_id": "Please choose an active ITI."},
                            }
                        ),
                        400,
                    )

            cur.execute(
                """
                INSERT INTO users (
                    full_name, username, email, password_hash, role,
                    iti_id, designation, is_active
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, 1)
                """,
                (full_name, username, email, pw_hash, role, iti_id, designation),
            )
            new_user_id = cur.lastrowid
    except pymysql.err.IntegrityError as exc:
        msg = str(exc)
        if "username" in msg:
            return (
                jsonify(
                    {
                        "error": "This username is already taken. Please choose another.",
                        "details": {"username": "Username already registered."},
                    }
                ),
                409,
            )
        if "email" in msg:
            return (
                jsonify(
                    {
                        "error": "This email address is already registered. Please sign in instead.",
                        "details": {"email": "Email already registered."},
                    }
                ),
                409,
            )
        return jsonify({"error": "Account could not be created due to duplicate details."}), 409

    profile = fetch_user_profile(new_user_id)
    log_audit(
        profile,
        "USER_REGISTER",
        "user",
        f"New {profile['role_label']} account created: {profile['username']}",
        entity_id=new_user_id,
        iti_id=profile["iti_id"],
    )
    return (
        jsonify(
            {
                "message": "Account created successfully! Please sign in with your new credentials.",
                "user": profile,
            }
        ),
        201,
    )


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    identifier = (data.get("identifier") or data.get("username") or data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not identifier or not password:
        return jsonify({"error": "Username/email and password are required."}), 400

    with db_cursor(commit=True) as cur:
        cur.execute(
            """
            SELECT id, username, email, password_hash, role, iti_id, is_active
            FROM users
            WHERE LOWER(username) = %s OR LOWER(email) = %s
            LIMIT 1
            """,
            (identifier, identifier),
        )
        user_row = cur.fetchone()

        if not user_row or not verify_password(user_row["password_hash"], password):
            return jsonify({"error": "Invalid credentials. Please check your username and password."}), 401

        if not user_row["is_active"]:
            return jsonify({"error": "Your account is deactivated. Please contact the Super Administrator."}), 403

        cur.execute("UPDATE users SET last_login = NOW() WHERE id = %s", (user_row["id"],))

    profile = fetch_user_profile(user_row["id"])
    token = create_access_token(user_row)
    log_audit(
        profile,
        "USER_LOGIN",
        "user",
        f"{profile['full_name']} signed in ({profile['role_label']})",
        entity_id=profile["id"],
        iti_id=profile["iti_id"],
    )

    return jsonify(
        {
            "message": f"Welcome back, {profile['full_name']}!",
            "token": token,
            "user": profile,
        }
    )


@auth_bp.route("/me", methods=["GET"])
@auth_required
def me():
    return jsonify({"user": g.current_user})


@auth_bp.route("/logout", methods=["POST"])
@auth_required
def logout():
    # Stateless JWT logout handled by client clearing token; endpoint confirms session sign-out.
    return jsonify({"message": "Logged out successfully."})


@auth_bp.route("/change-password", methods=["POST"])
@auth_required
def change_password():
    data = request.get_json(silent=True) or {}
    current_password = data.get("current_password") or ""
    new_password = data.get("new_password") or ""

    if not current_password or not new_password:
        return jsonify({"error": "Current password and new password are required."}), 400
    if len(new_password) < 6:
        return jsonify({"error": "New password must be at least 6 characters long."}), 400
    if current_password == new_password:
        return jsonify({"error": "New password must be different from your current password."}), 400

    with db_cursor(commit=True) as cur:
        cur.execute("SELECT password_hash FROM users WHERE id = %s", (g.current_user["id"],))
        row = cur.fetchone()
        if not row or not verify_password(row["password_hash"], current_password):
            return jsonify({"error": "Current password is incorrect."}), 400

        new_hash = hash_password(new_password)
        cur.execute("UPDATE users SET password_hash = %s WHERE id = %s", (new_hash, g.current_user["id"]))

    return jsonify({"message": "Password updated successfully."})


@auth_bp.route("/roles", methods=["GET"])
@auth_required
def list_roles():
    return jsonify(
        {
            "roles": [
                {"value": key, "label": label} for key, label in ROLE_LABELS.items()
            ]
        }
    )
