from datetime import datetime, timedelta, timezone
from functools import wraps
import jwt
from flask import g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash
from config import Config
from db import db_cursor


ROLE_LABELS = {
    "iti_admin": "ITI Administrator",
    "district_officer": "District Skill Training Officer",
    "super_admin": "Super Administrator",
}


def hash_password(password: str) -> str:
    """Hash a plaintext password securely using Werkzeug PBKDF2-SHA256."""
    return generate_password_hash(password, method="pbkdf2:sha256", salt_length=16)


def verify_password(password_hash: str, password: str) -> bool:
    """Verify plaintext password against stored hash."""
    return check_password_hash(password_hash, password)


def create_access_token(user: dict) -> str:
    """Issue a signed JWT containing user identity and role claims."""
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user["id"]),
        "username": user["username"],
        "role": user["role"],
        "iti_id": user["iti_id"],
        "iat": now,
        "exp": now + timedelta(hours=Config.JWT_EXPIRY_HOURS),
    }
    return jwt.encode(payload, Config.SECRET_KEY, algorithm="HS256")


def decode_access_token(token: str) -> dict:
    """Decode and validate a JWT access token."""
    return jwt.decode(token, Config.SECRET_KEY, algorithms=["HS256"])


def _extract_token():
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        return auth_header[7:].strip()
    return None


def fetch_user_profile(user_id: int):
    """Fetch fresh user profile joined with assigned ITI details."""
    with db_cursor() as cur:
        cur.execute(
            """
            SELECT
                u.id,
                u.full_name,
                u.username,
                u.email,
                u.role,
                u.iti_id,
                u.designation,
                u.is_active,
                u.last_login,
                u.created_at,
                i.code AS iti_code,
                i.name AS iti_name,
                i.short_name AS iti_short_name
            FROM users u
            LEFT JOIN itis i ON i.id = u.iti_id
            WHERE u.id = %s
            """,
            (user_id,),
        )
        user = cur.fetchone()
    if not user:
        return None
    user["role_label"] = ROLE_LABELS.get(user["role"], user["role"])
    user["is_active"] = bool(user["is_active"])
    if user.get("last_login"):
        user["last_login"] = user["last_login"].isoformat()
    if user.get("created_at"):
        user["created_at"] = user["created_at"].isoformat()
    return user


def auth_required(fn):
    """Decorator requiring a valid JWT and an active database user account."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = _extract_token()
        if not token:
            return jsonify({"error": "Authentication required. Please log in."}), 401
        try:
            payload = decode_access_token(token)
            user_id = int(payload["sub"])
        except jwt.ExpiredSignatureError:
            return jsonify({"error": "Session expired. Please log in again."}), 401
        except (jwt.InvalidTokenError, KeyError, ValueError):
            return jsonify({"error": "Invalid authentication token."}), 401

        user = fetch_user_profile(user_id)
        if not user:
            return jsonify({"error": "Account not found. Please log in again."}), 401
        if not user["is_active"]:
            return jsonify({"error": "Your account has been deactivated. Contact Super Admin."}), 403

        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper


def roles_required(*allowed_roles):
    """Decorator restricting endpoint access to specified roles."""

    def decorator(fn):
        @wraps(fn)
        @auth_required
        def wrapper(*args, **kwargs):
            user = g.current_user
            if user["role"] not in allowed_roles:
                return (
                    jsonify(
                        {
                            "error": "Access denied. You do not have permission for this action."
                        }
                    ),
                    403,
                )
            return fn(*args, **kwargs)

        return wrapper

    return decorator
