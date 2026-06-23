"""Flask Application Factory."""
import os
import sys

# Ensure stdout/stderr use UTF-8 on Windows
if sys.stdout.encoding != 'utf-8':
    sys.stdout.reconfigure(encoding='utf-8')
if sys.stderr.encoding != 'utf-8':
    sys.stderr.reconfigure(encoding='utf-8')
from flask import Flask, jsonify
# pyrefly: ignore [missing-import]
from dotenv import load_dotenv

from app.config import config_map
from app.extensions import mongo, jwt, bcrypt, cors, limiter, mail

load_dotenv()


def create_app(config_name=None):
    """Create and configure the Flask application."""
    app = Flask(__name__)
    app.url_map.strict_slashes = False  # Prevent 308 redirects that strip Authorization header

    # Load configuration
    config_name = config_name or os.environ.get('FLASK_ENV', 'development')
    app.config.from_object(config_map.get(config_name, config_map['default']))

    # Initialize extensions
    mongo.init_app(app)
    jwt.init_app(app)
    bcrypt.init_app(app)
    cors.init_app(app, resources={
        r"/api/*": {
            "origins": [app.config['FRONTEND_URL'], "http://localhost:5173", "http://localhost:3000"],
            "methods": ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            "allow_headers": ["Content-Type", "Authorization"],
            "supports_credentials": True
        }
    })
    limiter.init_app(app)
    mail.init_app(app)

    # Register blueprints
    from app.routes.auth import auth_bp
    from app.routes.tasks import tasks_bp
    from app.routes.teams import teams_bp
    from app.routes.users import users_bp
    from app.routes.analytics import analytics_bp
    from app.routes.files import files_bp
    from app.routes.ai import ai_bp
    from app.routes.admin import admin_bp

    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(tasks_bp, url_prefix='/api/tasks')
    app.register_blueprint(teams_bp, url_prefix='/api/teams')
    app.register_blueprint(users_bp, url_prefix='/api/users')
    app.register_blueprint(analytics_bp, url_prefix='/api/analytics')
    app.register_blueprint(files_bp, url_prefix='/api/files')
    app.register_blueprint(ai_bp, url_prefix='/api/ai')
    app.register_blueprint(admin_bp, url_prefix='/api/admin')

    # JWT error handlers
    @jwt.expired_token_loader
    def expired_token_callback(jwt_header, jwt_payload):
        return jsonify({'error': 'Token has expired', 'code': 'TOKEN_EXPIRED'}), 401

    @jwt.invalid_token_loader
    def invalid_token_callback(error):
        return jsonify({'error': 'Invalid token', 'code': 'TOKEN_INVALID'}), 401

    @jwt.unauthorized_loader
    def missing_token_callback(error):
        return jsonify({'error': 'Authorization token required', 'code': 'TOKEN_MISSING'}), 401

    @jwt.revoked_token_loader
    def revoked_token_callback(jwt_header, jwt_payload):
        return jsonify({'error': 'Token has been revoked', 'code': 'TOKEN_REVOKED'}), 401

    # Global error handlers
    @app.errorhandler(404)
    def not_found(e):
        return jsonify({'error': 'Resource not found'}), 404

    @app.errorhandler(405)
    def method_not_allowed(e):
        return jsonify({'error': 'Method not allowed'}), 405

    @app.errorhandler(429)
    def ratelimit_handler(e):
        return jsonify({'error': 'Too many requests. Please slow down.', 'code': 'RATE_LIMITED'}), 429

    @app.errorhandler(500)
    def internal_error(e):
        return jsonify({'error': 'Internal server error'}), 500

    # Health check
    @app.route('/api/health')
    def health_check():
        return jsonify({'status': 'healthy', 'message': 'Smart Task Management API is running'}), 200

    # Database indexes setup
    with app.app_context():
        _create_indexes()

    return app


def _create_indexes():
    """Create MongoDB indexes for performance optimization."""
    try:
        db = mongo.db

        # Users indexes
        db.users.create_index([('email', 1)], unique=True)
        db.users.create_index([('google_id', 1)], sparse=True)
        db.users.create_index([('email_verification_token', 1)], sparse=True)
        db.users.create_index([('password_reset_token', 1)], sparse=True)

        # Tasks indexes
        db.tasks.create_index([('creator', 1), ('status', 1)])
        db.tasks.create_index([('due_date', 1), ('status', 1)])
        db.tasks.create_index([('assignees', 1)])
        db.tasks.create_index([('team', 1)])
        db.tasks.create_index([('title', 'text'), ('description', 'text')])

        # Refresh tokens TTL index (auto-delete expired tokens)
        db.refresh_tokens.create_index([('expires_at', 1)], expireAfterSeconds=0)
        db.refresh_tokens.create_index([('token', 1)], unique=True)

        # Activities index
        db.activities.create_index([('user', 1), ('created_at', -1)])
        db.activities.create_index([('team', 1), ('created_at', -1)])

        print("[OK] Database indexes created successfully")
    except Exception as e:
        print(f"[WARN] Index creation warning: {e}")
