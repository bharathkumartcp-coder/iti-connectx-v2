from contextlib import contextmanager
import pymysql
from pymysql.cursors import DictCursor
from config import Config


def get_connection(include_db: bool = True):
    """Create a new MySQL connection using PyMySQL with DictCursor."""
    params = {
        "host": Config.DB_HOST,
        "port": Config.DB_PORT,
        "user": Config.DB_USER,
        "password": Config.DB_PASSWORD,
        "charset": "utf8mb4",
        "cursorclass": DictCursor,
        "autocommit": False,
        "connect_timeout": 5,
    }
    if include_db:
        params["database"] = Config.DB_NAME
        if Config.DB_SSL_CA:
        params["ssl_ca"] = Config.DB_SSL_CA
        params["ssl_verify_cert"] = True
        params["ssl_verify_identity"] = True

    return pymysql.connect(**params)


@contextmanager
def db_cursor(commit: bool = False):
    """Context manager providing a parameterized MySQL cursor with safe cleanup."""
    conn = get_connection(include_db=True)
    cursor = conn.cursor()
    try:
        yield cursor
        if commit:
            conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


def check_db_health():
    """Verify live MySQL connectivity and return status dict."""
    try:
        with db_cursor() as cur:
            cur.execute("SELECT DATABASE() AS db_name, VERSION() AS version")
            row = cur.fetchone()
            return {"connected": True, "database": row["db_name"], "version": row["version"]}
    except Exception as exc:
        return {"connected": False, "error": str(exc)}
