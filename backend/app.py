import pymysql
from flask import Flask, jsonify
from flask_cors import CORS
from config import Config
from db import check_db_health
from routes.auth_routes import auth_bp
from routes.beneficiary_routes import beneficiary_bp
from routes.dashboard_routes import dashboard_bp
from routes.iti_routes import iti_bp
from routes.user_routes import user_bp
from routes.report_routes import report_bp
from routes.audit_routes import audit_bp


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    CORS(
        app,
        resources={r"/api/*": {"origins": Config.CORS_ORIGINS}},
        supports_credentials=True,
        expose_headers=["Content-Disposition"],
    )

    # Register REST API Blueprints
    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(beneficiary_bp, url_prefix="/api/beneficiaries")
    app.register_blueprint(dashboard_bp, url_prefix="/api/dashboard")
    app.register_blueprint(iti_bp, url_prefix="/api/itis")
    app.register_blueprint(user_bp, url_prefix="/api/users")
    app.register_blueprint(report_bp, url_prefix="/api/reports")
    app.register_blueprint(audit_bp, url_prefix="/api/audit-logs")

    @app.route("/api/health", methods=["GET"])
    def health_check():
        db_status = check_db_health()
        status_code = 200 if db_status["connected"] else 503
        return (
            jsonify(
                {
                    "service": "ITI ConnectX API",
                    "problem_statement": "KKH-37",
                    "status": "ok" if db_status["connected"] else "degraded",
                    "database": db_status,
                }
            ),
            status_code,
        )

    @app.route("/", methods=["GET"])
    def index():
        return jsonify(
            {
                "name": "ITI ConnectX – Unified Beneficiary Intelligence & Management Platform",
                "version": "1.0.0",
                "api_base": "/api",
                "health": "/api/health",
            }
        )

    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"error": "Requested API endpoint not found."}), 404

    @app.errorhandler(405)
    def method_not_allowed(_err):
        return jsonify({"error": "HTTP method not allowed for this endpoint."}), 405

    @app.errorhandler(pymysql.err.OperationalError)
    def handle_db_operational_error(err):
        code = err.args[0] if err.args else None
        if code in (2003, 2002, 1045):
            return (
                jsonify(
                    {
                        "error": "Database connection failed. Please ensure MySQL (XAMPP) is running and check DB credentials in backend/.env."
                    }
                ),
                503,
            )
        if code == 1049:
            return (
                jsonify(
                    {
                        "error": "Database 'iti_connectx' not found. Run 'python init_db.py' in the backend folder to create and seed it."
                    }
                ),
                503,
            )
        return jsonify({"error": f"Database error: {str(err)}"}), 503

    @app.errorhandler(pymysql.err.ProgrammingError)
    def handle_db_programming_error(err):
        code = err.args[0] if err.args else None
        if code == 1146:
            return (
                jsonify(
                    {
                        "error": "Database tables are missing. Run 'python init_db.py --reset' in the backend folder."
                    }
                ),
                503,
            )
        return jsonify({"error": "Database query error occurred."}), 500

    @app.errorhandler(500)
    def server_error(_err):
        return jsonify({"error": "An unexpected internal server error occurred."}), 500

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host=Config.HOST, port=Config.PORT, debug=Config.FLASK_DEBUG)
