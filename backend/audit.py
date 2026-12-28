"""Lightweight helper to record real user actions into the audit_logs MySQL table."""

from db import db_cursor


def log_audit(
    user: dict | None,
    action: str,
    entity_type: str,
    summary: str,
    entity_id: int | None = None,
    iti_id: int | None = None,
    cursor=None,
):
    """Insert an audit entry using an existing cursor or opening a short transaction."""
    user_id = user.get("id") if user else None
    actor_name = user.get("full_name") if user else "System"
    actor_role = user.get("role") if user else "system"
    scoped_iti = iti_id if iti_id is not None else (user.get("iti_id") if user else None)

    sql = """
        INSERT INTO audit_logs (
            user_id, actor_name, actor_role, iti_id, action, entity_type, entity_id, summary
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
    """
    params = (user_id, actor_name, actor_role, scoped_iti, action, entity_type, entity_id, summary[:255])

    try:
        if cursor is not None:
            cursor.execute(sql, params)
        else:
            with db_cursor(commit=True) as cur:
                cur.execute(sql, params)
    except Exception:
        # Never block a primary user workflow if audit logging encounters a transient issue
        pass
