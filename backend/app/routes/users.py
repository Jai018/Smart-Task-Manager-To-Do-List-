"""Users public profile route."""
from flask import Blueprint, request
from bson import ObjectId

from app.extensions import mongo
from app.middleware.jwt_required import jwt_required_custom
from app.utils.helpers import serialize_doc, success_response, error_response, is_valid_object_id

users_bp = Blueprint('users', __name__)


@users_bp.route('/search', methods=['GET'])
@jwt_required_custom
def search_users(current_user):
    """Search users by name or email (for task assignment)."""
    query = request.args.get('q', '').strip()
    if not query or len(query) < 2:
        return error_response("Search query must be at least 2 characters")

    users = list(mongo.db.users.find(
        {
            '$or': [
                {'name': {'$regex': query, '$options': 'i'}},
                {'email': {'$regex': query, '$options': 'i'}}
            ],
            'is_active': True
        },
        {'name': 1, 'email': 1, 'avatar': 1, 'role': 1}
    ).limit(10))

    return success_response(data={'users': [serialize_doc(u) for u in users]})


@users_bp.route('/<user_id>', methods=['GET'])
@jwt_required_custom
def get_user_profile(current_user, user_id):
    """Get a user's public profile."""
    if not is_valid_object_id(user_id):
        return error_response("Invalid user ID", 400)

    user = mongo.db.users.find_one(
        {'_id': ObjectId(user_id)},
        {'password': 0, 'email_verification_token': 0, 'password_reset_token': 0, 'login_activity': 0}
    )

    if not user:
        return error_response("User not found", 404)

    return success_response(data={'user': serialize_doc(user)})
