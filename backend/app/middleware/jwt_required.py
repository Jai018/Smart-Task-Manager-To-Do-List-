"""JWT Authentication middleware decorator."""
from functools import wraps
from flask import jsonify
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
from app.extensions import mongo
from bson import ObjectId


def jwt_required_custom(fn):
    """
    Custom JWT decorator that also loads the full user from DB
    and attaches it to the request context.
    """
    @wraps(fn)
    def wrapper(*args, **kwargs):
        try:
            verify_jwt_in_request()
            user_id = get_jwt_identity()
            user = mongo.db.users.find_one({'_id': ObjectId(user_id)})

            if not user:
                return jsonify({'error': 'User not found'}), 401

            if not user.get('is_active', True):
                return jsonify({'error': 'Account has been deactivated'}), 403

            if user.get('is_locked', False):
                return jsonify({'error': 'Account is locked due to too many failed attempts'}), 403

            if not user.get('is_verified', False):
                return jsonify({'error': 'Please verify your email before proceeding'}), 403

            # Attach user to kwargs
            kwargs['current_user'] = user
            return fn(*args, **kwargs)

        except Exception as e:
            return jsonify({'error': str(e)}), 401

    return wrapper
