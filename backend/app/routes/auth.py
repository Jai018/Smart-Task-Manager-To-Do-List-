"""Authentication routes: register, login, OAuth, password management."""
from datetime import datetime, timezone, timedelta
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import create_access_token, create_refresh_token, get_jwt_identity, jwt_required
from bson import ObjectId
import requests as http_requests

from app.extensions import mongo, bcrypt, limiter
from app.utils.security import (
    validate_password_strength, generate_secure_token,
    hash_token, validate_email
)
from app.utils.helpers import serialize_doc, utc_now, success_response, error_response
from app.services.email_service import send_verification_email, send_password_reset_email
from app.middleware.jwt_required import jwt_required_custom

auth_bp = Blueprint('auth', __name__)


# ─────────────────────────────────────────────
# REGISTRATION
# ─────────────────────────────────────────────

@auth_bp.route('/register', methods=['POST'])
@limiter.limit("10 per hour")
def register():
    """Register a new user account."""
    data = request.get_json()
    if not data:
        return error_response("Request body is required")

    name = data.get('name', '').strip()
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    # Validate inputs
    if not name or not email or not password:
        return error_response("Name, email, and password are required")

    if len(name) < 2 or len(name) > 100:
        return error_response("Name must be between 2 and 100 characters")

    if not validate_email(email):
        return error_response("Invalid email format")

    pwd_check = validate_password_strength(password)
    if not pwd_check['valid']:
        return error_response("Password does not meet requirements", errors=pwd_check['errors'])

    # Check if user already exists
    if mongo.db.users.find_one({'email': email}):
        return error_response("An account with this email already exists", 409)

    # Hash password
    hashed_pw = bcrypt.generate_password_hash(password).decode('utf-8')

    # In development mode, auto-verify accounts (no email server needed)
    is_dev = current_app.config.get('DEBUG', False)
    verify_token = generate_secure_token(32)
    verify_expires = utc_now() + timedelta(seconds=current_app.config['EMAIL_VERIFY_EXPIRES'])

    # Create user document
    user = {
        'name': name,
        'email': email,
        'password': hashed_pw,
        'role': 'user',
        'avatar': f"https://ui-avatars.com/api/?name={name.replace(' ', '+')}&background=6366f1&color=fff&size=128",
        'is_verified': is_dev,  # Auto-verify in development; requires email verification in production
        'is_active': True,
        'is_locked': False,
        'failed_login_attempts': 0,
        'google_id': None,
        'email_verification_token': None if is_dev else verify_token,
        'email_verification_expires': None if is_dev else verify_expires,
        'password_reset_token': None,
        'password_reset_expires': None,
        'teams': [],
        'login_activity': [],
        'preferences': {'theme': 'dark', 'notifications_enabled': True},
        'created_at': utc_now(),
        'updated_at': utc_now()
    }

    result = mongo.db.users.insert_one(user)

    # Send verification email (only in production / when email is configured)
    if not is_dev:
        try:
            send_verification_email(email, name, verify_token)
        except Exception as e:
            current_app.logger.error(f"Verification email failed: {e}")

    msg = ("Account created successfully! You can now log in."
           if is_dev else
           "Account created! Please check your email to verify your account.")

    return success_response(
        data={'user_id': str(result.inserted_id)},
        message=msg,
        status_code=201
    )


# ─────────────────────────────────────────────
# EMAIL VERIFICATION
# ─────────────────────────────────────────────

@auth_bp.route('/verify-email/<token>', methods=['GET'])
def verify_email(token):
    """Verify user email with token."""
    user = mongo.db.users.find_one({
        'email_verification_token': token,
        'email_verification_expires': {'$gt': utc_now()}
    })

    if not user:
        return error_response("Invalid or expired verification token", 400)

    mongo.db.users.update_one(
        {'_id': user['_id']},
        {'$set': {
            'is_verified': True,
            'email_verification_token': None,
            'email_verification_expires': None,
            'updated_at': utc_now()
        }}
    )

    return success_response(message="Email verified successfully! You can now log in.")


@auth_bp.route('/resend-verification', methods=['POST'])
@limiter.limit("3 per hour")
def resend_verification():
    """Resend email verification link."""
    data = request.get_json()
    email = data.get('email', '').strip().lower()

    user = mongo.db.users.find_one({'email': email})
    if not user:
        return success_response(message="If this email exists, a verification link has been sent.")

    if user.get('is_verified'):
        return error_response("Email is already verified")

    verify_token = generate_secure_token(32)
    verify_expires = utc_now() + timedelta(seconds=current_app.config['EMAIL_VERIFY_EXPIRES'])

    mongo.db.users.update_one(
        {'_id': user['_id']},
        {'$set': {
            'email_verification_token': verify_token,
            'email_verification_expires': verify_expires
        }}
    )

    try:
        send_verification_email(email, user['name'], verify_token)
    except Exception:
        pass

    return success_response(message="Verification email sent.")


# ─────────────────────────────────────────────
# LOGIN
# ─────────────────────────────────────────────

@auth_bp.route('/login', methods=['POST'])
@limiter.limit("10 per 15 minutes")
def login():
    """Login with email and password."""
    data = request.get_json()
    if not data:
        return error_response("Request body is required")

    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    if not email or not password:
        return error_response("Email and password are required")

    user = mongo.db.users.find_one({'email': email})

    if not user:
        return error_response("Invalid email or password", 401)

    # Check account lock
    if user.get('is_locked', False):
        return error_response(
            "Account is temporarily locked due to too many failed login attempts. "
            "Please try again in 30 minutes or contact support.", 403
        )

    if not user.get('is_active', True):
        return error_response("Account has been deactivated", 403)

    # Verify password
    if not bcrypt.check_password_hash(user['password'], password):
        attempts = user.get('failed_login_attempts', 0) + 1
        max_attempts = current_app.config.get('MAX_LOGIN_ATTEMPTS', 5)

        update = {'failed_login_attempts': attempts, 'updated_at': utc_now()}
        if attempts >= max_attempts:
            update['is_locked'] = True

        mongo.db.users.update_one({'_id': user['_id']}, {'$set': update})

        remaining = max_attempts - attempts
        if remaining > 0:
            return error_response(f"Invalid email or password. {remaining} attempts remaining.", 401)
        else:
            return error_response("Account locked due to too many failed attempts.", 403)

    if not user.get('is_verified', False):
        return error_response("Please verify your email address before logging in.", 403)

    # Reset failed attempts
    mongo.db.users.update_one(
        {'_id': user['_id']},
        {'$set': {'failed_login_attempts': 0, 'is_locked': False, 'updated_at': utc_now()}}
    )

    # Record login activity
    user_agent = request.headers.get('User-Agent', '')
    ip_address = request.remote_addr
    activity = {
        'timestamp': utc_now(),
        'ip_address': ip_address,
        'browser': user_agent[:200],
        'device': _parse_device(user_agent),
        'location': 'Unknown'
    }
    mongo.db.users.update_one(
        {'_id': user['_id']},
        {'$push': {'login_activity': {'$each': [activity], '$slice': -20}}}
    )

    # Generate tokens
    user_id = str(user['_id'])
    access_token = create_access_token(identity=user_id)
    refresh_token = create_refresh_token(identity=user_id)

    # Store hashed refresh token
    _store_refresh_token(user_id, refresh_token)

    return success_response(
        data={
            'access_token': access_token,
            'refresh_token': refresh_token,
            'user': _safe_user(user)
        },
        message="Login successful"
    )


# ─────────────────────────────────────────────
# TOKEN REFRESH
# ─────────────────────────────────────────────

@auth_bp.route('/refresh', methods=['POST'])
@jwt_required(refresh=True)
def refresh():
    """Refresh access token using refresh token."""
    user_id = get_jwt_identity()
    data = request.get_json() or {}
    refresh_token_value = request.headers.get('Authorization', '').replace('Bearer ', '')

    # Validate refresh token in DB
    token_hash = hash_token(refresh_token_value)
    stored = mongo.db.refresh_tokens.find_one({
        'user': ObjectId(user_id),
        'token': token_hash,
        'revoked': False,
        'expires_at': {'$gt': utc_now()}
    })

    if not stored:
        return error_response("Invalid or expired refresh token", 401)

    # Rotate: revoke old, create new
    mongo.db.refresh_tokens.update_one(
        {'_id': stored['_id']},
        {'$set': {'revoked': True}}
    )

    new_access_token = create_access_token(identity=user_id)
    new_refresh_token = create_refresh_token(identity=user_id)
    _store_refresh_token(user_id, new_refresh_token)

    return success_response(data={
        'access_token': new_access_token,
        'refresh_token': new_refresh_token
    })


# ─────────────────────────────────────────────
# LOGOUT
# ─────────────────────────────────────────────

@auth_bp.route('/logout', methods=['POST'])
@jwt_required_custom
def logout(current_user):
    """Revoke all refresh tokens for current user."""
    user_id = str(current_user['_id'])
    mongo.db.refresh_tokens.update_many(
        {'user': ObjectId(user_id)},
        {'$set': {'revoked': True}}
    )
    return success_response(message="Logged out successfully")


# ─────────────────────────────────────────────
# FORGOT / RESET PASSWORD
# ─────────────────────────────────────────────

@auth_bp.route('/forgot-password', methods=['POST'])
@limiter.limit("5 per hour")
def forgot_password():
    """Send password reset email."""
    data = request.get_json()
    email = data.get('email', '').strip().lower()

    # Always return success to prevent user enumeration
    user = mongo.db.users.find_one({'email': email})
    if user:
        reset_token = generate_secure_token(32)
        reset_expires = utc_now() + timedelta(seconds=current_app.config['PASSWORD_RESET_EXPIRES'])

        mongo.db.users.update_one(
            {'_id': user['_id']},
            {'$set': {
                'password_reset_token': reset_token,
                'password_reset_expires': reset_expires,
                'updated_at': utc_now()
            }}
        )
        try:
            send_password_reset_email(email, user['name'], reset_token)
        except Exception:
            pass

    return success_response(message="If this email exists, you'll receive a reset link shortly.")


@auth_bp.route('/reset-password/<token>', methods=['POST'])
@limiter.limit("5 per hour")
def reset_password(token):
    """Reset password with token."""
    data = request.get_json()
    new_password = data.get('password', '')

    pwd_check = validate_password_strength(new_password)
    if not pwd_check['valid']:
        return error_response("Password does not meet requirements", errors=pwd_check['errors'])

    user = mongo.db.users.find_one({
        'password_reset_token': token,
        'password_reset_expires': {'$gt': utc_now()}
    })

    if not user:
        return error_response("Invalid or expired reset token", 400)

    hashed = bcrypt.generate_password_hash(new_password).decode('utf-8')
    mongo.db.users.update_one(
        {'_id': user['_id']},
        {'$set': {
            'password': hashed,
            'password_reset_token': None,
            'password_reset_expires': None,
            'failed_login_attempts': 0,
            'is_locked': False,
            'updated_at': utc_now()
        }}
    )

    # Revoke all refresh tokens (force re-login)
    mongo.db.refresh_tokens.update_many(
        {'user': user['_id']},
        {'$set': {'revoked': True}}
    )

    return success_response(message="Password reset successfully! Please log in with your new password.")


# ─────────────────────────────────────────────
# GOOGLE OAUTH
# ─────────────────────────────────────────────

@auth_bp.route('/google', methods=['GET'])
def google_oauth():
    """Redirect to Google OAuth consent screen."""
    google_auth_url = (
        "https://accounts.google.com/o/oauth2/auth"
        f"?client_id={current_app.config['GOOGLE_CLIENT_ID']}"
        f"&redirect_uri={current_app.config['GOOGLE_REDIRECT_URI']}"
        "&response_type=code"
        "&scope=openid email profile"
        "&access_type=offline"
        "&prompt=consent"
    )
    return jsonify({'auth_url': google_auth_url})


@auth_bp.route('/google/callback', methods=['GET'])
def google_callback():
    """Handle Google OAuth callback."""
    code = request.args.get('code')
    if not code:
        return error_response("Authorization code not provided", 400)

    # Exchange code for tokens
    token_response = http_requests.post(
        'https://oauth2.googleapis.com/token',
        data={
            'code': code,
            'client_id': current_app.config['GOOGLE_CLIENT_ID'],
            'client_secret': current_app.config['GOOGLE_CLIENT_SECRET'],
            'redirect_uri': current_app.config['GOOGLE_REDIRECT_URI'],
            'grant_type': 'authorization_code'
        }
    )

    if not token_response.ok:
        return error_response("Failed to exchange authorization code", 400)

    token_data = token_response.json()
    google_access_token = token_data.get('access_token')

    # Get user info from Google
    user_info_response = http_requests.get(
        'https://www.googleapis.com/oauth2/v1/userinfo',
        headers={'Authorization': f'Bearer {google_access_token}'}
    )

    if not user_info_response.ok:
        return error_response("Failed to get user info from Google", 400)

    google_user = user_info_response.json()
    google_id = google_user.get('id')
    email = google_user.get('email', '').lower()
    name = google_user.get('name', '')
    avatar = google_user.get('picture', '')

    # Find or create user
    user = mongo.db.users.find_one({'$or': [{'google_id': google_id}, {'email': email}]})

    if user:
        # Update Google ID if not set
        if not user.get('google_id'):
            mongo.db.users.update_one(
                {'_id': user['_id']},
                {'$set': {'google_id': google_id, 'is_verified': True, 'updated_at': utc_now()}}
            )
    else:
        # Create new user
        new_user = {
            'name': name,
            'email': email,
            'password': None,
            'role': 'user',
            'avatar': avatar,
            'is_verified': True,
            'is_active': True,
            'is_locked': False,
            'failed_login_attempts': 0,
            'google_id': google_id,
            'email_verification_token': None,
            'email_verification_expires': None,
            'password_reset_token': None,
            'password_reset_expires': None,
            'teams': [],
            'login_activity': [],
            'preferences': {'theme': 'dark', 'notifications_enabled': True},
            'created_at': utc_now(),
            'updated_at': utc_now()
        }
        result = mongo.db.users.insert_one(new_user)
        user = mongo.db.users.find_one({'_id': result.inserted_id})

    user_id = str(user['_id'])
    access_token = create_access_token(identity=user_id)
    refresh_token = create_refresh_token(identity=user_id)
    _store_refresh_token(user_id, refresh_token)

    frontend_url = current_app.config['FRONTEND_URL']
    redirect_url = (
        f"{frontend_url}/auth/callback"
        f"?access_token={access_token}"
        f"&refresh_token={refresh_token}"
    )
    return jsonify({'redirect_url': redirect_url, 'access_token': access_token, 'refresh_token': refresh_token})


# ─────────────────────────────────────────────
# CURRENT USER
# ─────────────────────────────────────────────

@auth_bp.route('/me', methods=['GET'])
@jwt_required_custom
def get_me(current_user):
    """Get current user's profile."""
    return success_response(data={'user': _safe_user(current_user)})


@auth_bp.route('/me', methods=['PUT'])
@jwt_required_custom
def update_me(current_user):
    """Update current user's profile."""
    data = request.get_json()
    allowed_fields = ['name', 'avatar', 'preferences']
    updates = {k: v for k, v in data.items() if k in allowed_fields}
    updates['updated_at'] = utc_now()

    mongo.db.users.update_one({'_id': current_user['_id']}, {'$set': updates})
    updated_user = mongo.db.users.find_one({'_id': current_user['_id']})
    return success_response(data={'user': _safe_user(updated_user)}, message="Profile updated successfully")


@auth_bp.route('/login-activity', methods=['GET'])
@jwt_required_custom
def login_activity(current_user):
    """Get user's recent login activity."""
    activity = current_user.get('login_activity', [])
    # Return most recent first
    return success_response(data={'activity': list(reversed(activity[-10:]))})


@auth_bp.route('/change-password', methods=['POST'])
@jwt_required_custom
def change_password(current_user):
    """Change password (when already logged in)."""
    data = request.get_json()
    current_password = data.get('current_password', '')
    new_password = data.get('new_password', '')

    if not current_user.get('password'):
        return error_response("Cannot change password for Google OAuth accounts")

    if not bcrypt.check_password_hash(current_user['password'], current_password):
        return error_response("Current password is incorrect", 401)

    pwd_check = validate_password_strength(new_password)
    if not pwd_check['valid']:
        return error_response("New password does not meet requirements", errors=pwd_check['errors'])

    hashed = bcrypt.generate_password_hash(new_password).decode('utf-8')
    mongo.db.users.update_one(
        {'_id': current_user['_id']},
        {'$set': {'password': hashed, 'updated_at': utc_now()}}
    )
    return success_response(message="Password changed successfully")


# ─────────────────────────────────────────────
# PRIVATE HELPERS
# ─────────────────────────────────────────────

def _safe_user(user: dict) -> dict:
    """Return user dict without sensitive fields."""
    user_copy = serialize_doc(dict(user))
    for field in ['password', 'email_verification_token', 'email_verification_expires',
                  'password_reset_token', 'password_reset_expires', 'login_activity']:
        user_copy.pop(field, None)
    return user_copy


def _store_refresh_token(user_id: str, token: str):
    """Store hashed refresh token in DB."""
    expires_delta = current_app.config['JWT_REFRESH_TOKEN_EXPIRES']
    if isinstance(expires_delta, int):
        expires_delta = timedelta(seconds=expires_delta)

    mongo.db.refresh_tokens.insert_one({
        'user': ObjectId(user_id),
        'token': hash_token(token),
        'expires_at': utc_now() + expires_delta,
        'revoked': False,
        'created_at': utc_now()
    })


def _parse_device(user_agent: str) -> str:
    """Simple device type parser."""
    ua_lower = user_agent.lower()
    if 'mobile' in ua_lower or 'android' in ua_lower:
        return 'Mobile'
    elif 'tablet' in ua_lower or 'ipad' in ua_lower:
        return 'Tablet'
    else:
        return 'Desktop'
