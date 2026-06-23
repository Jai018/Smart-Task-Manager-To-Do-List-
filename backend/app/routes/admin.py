"""Admin routes: user management, system analytics (Admin only)."""
from flask import Blueprint, request
from bson import ObjectId

from app.extensions import mongo
from app.middleware.jwt_required import jwt_required_custom
from app.middleware.role_required import role_required
from app.utils.helpers import serialize_doc, utc_now, success_response, error_response, is_valid_object_id

admin_bp = Blueprint('admin', __name__)


def _safe_user(user: dict) -> dict:
    sensitive = ['password', 'email_verification_token', 'password_reset_token']
    u = serialize_doc(dict(user))
    for f in sensitive:
        u.pop(f, None)
    return u


@admin_bp.route('/users', methods=['GET'])
@jwt_required_custom
@role_required('admin')
def list_all_users(current_user):
    """Admin: List all users with pagination."""
    page = max(1, int(request.args.get('page', 1)))
    per_page = min(100, int(request.args.get('per_page', 20)))

    total = mongo.db.users.count_documents({})
    users = list(
        mongo.db.users.find({}, {'password': 0, 'email_verification_token': 0, 'password_reset_token': 0})
        .sort('created_at', -1)
        .skip((page - 1) * per_page)
        .limit(per_page)
    )

    return success_response(data={
        'users': [serialize_doc(u) for u in users],
        'total': total,
        'page': page,
        'per_page': per_page
    })


@admin_bp.route('/users/<user_id>/role', methods=['PUT'])
@jwt_required_custom
@role_required('admin')
def change_user_role(current_user, user_id):
    """Admin: Change a user's role."""
    if not is_valid_object_id(user_id):
        return error_response("Invalid user ID", 400)

    data = request.get_json()
    new_role = data.get('role')
    if new_role not in ['admin', 'manager', 'user']:
        return error_response("Invalid role. Must be: admin, manager, or user")

    if str(current_user['_id']) == user_id:
        return error_response("You cannot change your own role")

    result = mongo.db.users.update_one(
        {'_id': ObjectId(user_id)},
        {'$set': {'role': new_role, 'updated_at': utc_now()}}
    )

    if result.matched_count == 0:
        return error_response("User not found", 404)

    return success_response(message=f"User role changed to {new_role}")


@admin_bp.route('/users/<user_id>/lock', methods=['PUT'])
@jwt_required_custom
@role_required('admin')
def lock_unlock_user(current_user, user_id):
    """Admin: Lock or unlock a user account."""
    if not is_valid_object_id(user_id):
        return error_response("Invalid user ID", 400)

    data = request.get_json()
    locked = bool(data.get('locked', True))

    mongo.db.users.update_one(
        {'_id': ObjectId(user_id)},
        {'$set': {'is_locked': locked, 'failed_login_attempts': 0, 'updated_at': utc_now()}}
    )

    action = "locked" if locked else "unlocked"
    return success_response(message=f"User account {action}")


@admin_bp.route('/users/<user_id>', methods=['DELETE'])
@jwt_required_custom
@role_required('admin')
def delete_user(current_user, user_id):
    """Admin: Delete a user account."""
    if not is_valid_object_id(user_id):
        return error_response("Invalid user ID", 400)

    if str(current_user['_id']) == user_id:
        return error_response("You cannot delete your own account")

    mongo.db.users.delete_one({'_id': ObjectId(user_id)})
    return success_response(message="User deleted successfully")


@admin_bp.route('/analytics', methods=['GET'])
@jwt_required_custom
@role_required('admin')
def system_analytics(current_user):
    """Admin: System-wide analytics."""
    total_users = mongo.db.users.count_documents({})
    verified_users = mongo.db.users.count_documents({'is_verified': True})
    total_tasks = mongo.db.tasks.count_documents({})
    completed_tasks = mongo.db.tasks.count_documents({'status': 'completed'})
    total_teams = mongo.db.teams.count_documents({})

    return success_response(data={
        'total_users': total_users,
        'verified_users': verified_users,
        'total_tasks': total_tasks,
        'completed_tasks': completed_tasks,
        'total_teams': total_teams,
        'system_completion_rate': round(completed_tasks / total_tasks * 100, 1) if total_tasks > 0 else 0
    })
