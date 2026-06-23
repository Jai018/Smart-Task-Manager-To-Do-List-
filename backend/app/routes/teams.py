"""Team collaboration routes."""
import secrets
from flask import Blueprint, request
from bson import ObjectId

from app.extensions import mongo
from app.middleware.jwt_required import jwt_required_custom
from app.utils.helpers import serialize_doc, utc_now, success_response, error_response, is_valid_object_id
from app.services.email_service import send_team_invite_email

teams_bp = Blueprint('teams', __name__)


@teams_bp.route('/', methods=['GET'])
@jwt_required_custom
def get_teams(current_user):
    """Get all teams the current user is a member of."""
    user_id = current_user['_id']
    teams = list(mongo.db.teams.find({
        '$or': [
            {'owner': user_id},
            {'members.user': user_id}
        ]
    }))
    return success_response(data={'teams': [serialize_doc(t) for t in teams]})


@teams_bp.route('/', methods=['POST'])
@jwt_required_custom
def create_team(current_user):
    """Create a new team."""
    data = request.get_json()
    name = data.get('name', '').strip()
    if not name:
        return error_response("Team name is required")
    if len(name) > 100:
        return error_response("Team name must be under 100 characters")

    invite_code = secrets.token_urlsafe(12)
    team = {
        'name': name,
        'description': data.get('description', '').strip(),
        'owner': current_user['_id'],
        'members': [],
        'invite_code': invite_code,
        'tasks': [],
        'created_at': utc_now(),
        'updated_at': utc_now()
    }

    result = mongo.db.teams.insert_one(team)
    team['_id'] = result.inserted_id

    # Add owner to user's teams list
    mongo.db.users.update_one(
        {'_id': current_user['_id']},
        {'$addToSet': {'teams': result.inserted_id}}
    )

    return success_response(data={'team': serialize_doc(team)}, status_code=201)


@teams_bp.route('/<team_id>', methods=['GET'])
@jwt_required_custom
def get_team(current_user, team_id):
    """Get team details."""
    if not is_valid_object_id(team_id):
        return error_response("Invalid team ID", 400)

    team = mongo.db.teams.find_one({'_id': ObjectId(team_id)})
    if not team:
        return error_response("Team not found", 404)

    if not _is_team_member(team, current_user):
        return error_response("Access denied", 403)

    return success_response(data={'team': serialize_doc(team)})


@teams_bp.route('/<team_id>', methods=['PUT'])
@jwt_required_custom
def update_team(current_user, team_id):
    """Update team details (owner/admin only)."""
    if not is_valid_object_id(team_id):
        return error_response("Invalid team ID", 400)

    team = mongo.db.teams.find_one({'_id': ObjectId(team_id)})
    if not team:
        return error_response("Team not found", 404)

    if not _is_team_manager(team, current_user):
        return error_response("Only the team owner or admin can update team details", 403)

    data = request.get_json()
    updates = {}
    for field in ['name', 'description']:
        if field in data:
            updates[field] = data[field]
    updates['updated_at'] = utc_now()

    mongo.db.teams.update_one({'_id': ObjectId(team_id)}, {'$set': updates})
    updated = mongo.db.teams.find_one({'_id': ObjectId(team_id)})
    return success_response(data={'team': serialize_doc(updated)})


@teams_bp.route('/<team_id>', methods=['DELETE'])
@jwt_required_custom
def delete_team(current_user, team_id):
    """Delete a team (owner/admin only)."""
    if not is_valid_object_id(team_id):
        return error_response("Invalid team ID", 400)

    team = mongo.db.teams.find_one({'_id': ObjectId(team_id)})
    if not team:
        return error_response("Team not found", 404)

    if str(team['owner']) != str(current_user['_id']) and current_user.get('role') != 'admin':
        return error_response("Only the team owner can delete the team", 403)

    mongo.db.teams.delete_one({'_id': ObjectId(team_id)})
    return success_response(message="Team deleted successfully")


@teams_bp.route('/<team_id>/invite', methods=['POST'])
@jwt_required_custom
def invite_member(current_user, team_id):
    """Invite a member to the team via email."""
    if not is_valid_object_id(team_id):
        return error_response("Invalid team ID", 400)

    team = mongo.db.teams.find_one({'_id': ObjectId(team_id)})
    if not team:
        return error_response("Team not found", 404)

    if not _is_team_manager(team, current_user):
        return error_response("Only team managers can invite members", 403)

    data = request.get_json()
    email = data.get('email', '').strip().lower()
    if not email:
        return error_response("Email is required")

    try:
        send_team_invite_email(
            member_email=email,
            inviter_name=current_user['name'],
            team_name=team['name'],
            invite_code=team['invite_code']
        )
    except Exception as e:
        return error_response(f"Failed to send invitation: {str(e)}")

    return success_response(message=f"Invitation sent to {email}")


@teams_bp.route('/join/<invite_code>', methods=['POST'])
@jwt_required_custom
def join_team(current_user, invite_code):
    """Join a team using invite code."""
    team = mongo.db.teams.find_one({'invite_code': invite_code})
    if not team:
        return error_response("Invalid invite code", 404)

    # Check if already a member
    if _is_team_member(team, current_user):
        return error_response("You are already a member of this team")

    member_entry = {
        'user': current_user['_id'],
        'role': 'member',
        'joined_at': utc_now()
    }

    mongo.db.teams.update_one(
        {'_id': team['_id']},
        {'$push': {'members': member_entry}, '$set': {'updated_at': utc_now()}}
    )
    mongo.db.users.update_one(
        {'_id': current_user['_id']},
        {'$addToSet': {'teams': team['_id']}}
    )

    return success_response(message=f"Successfully joined team: {team['name']}")


@teams_bp.route('/<team_id>/members/<user_id>', methods=['DELETE'])
@jwt_required_custom
def remove_member(current_user, team_id, user_id):
    """Remove a member from the team."""
    if not is_valid_object_id(team_id) or not is_valid_object_id(user_id):
        return error_response("Invalid ID", 400)

    team = mongo.db.teams.find_one({'_id': ObjectId(team_id)})
    if not team:
        return error_response("Team not found", 404)

    # Can remove self OR manager can remove others
    is_self = str(current_user['_id']) == user_id
    if not is_self and not _is_team_manager(team, current_user):
        return error_response("Insufficient permissions", 403)

    mongo.db.teams.update_one(
        {'_id': ObjectId(team_id)},
        {'$pull': {'members': {'user': ObjectId(user_id)}}}
    )
    mongo.db.users.update_one(
        {'_id': ObjectId(user_id)},
        {'$pull': {'teams': ObjectId(team_id)}}
    )

    return success_response(message="Member removed successfully")


@teams_bp.route('/<team_id>/tasks', methods=['GET'])
@jwt_required_custom
def get_team_tasks(current_user, team_id):
    """Get all tasks assigned to a team."""
    if not is_valid_object_id(team_id):
        return error_response("Invalid team ID", 400)

    team = mongo.db.teams.find_one({'_id': ObjectId(team_id)})
    if not team or not _is_team_member(team, current_user):
        return error_response("Team not found or access denied", 404)

    tasks = list(mongo.db.tasks.find({'team': ObjectId(team_id)}).sort('created_at', -1))
    return success_response(data={'tasks': [serialize_doc(t) for t in tasks]})


@teams_bp.route('/<team_id>/activity', methods=['GET'])
@jwt_required_custom
def get_team_activity(current_user, team_id):
    """Get team activity feed."""
    if not is_valid_object_id(team_id):
        return error_response("Invalid team ID", 400)

    team = mongo.db.teams.find_one({'_id': ObjectId(team_id)})
    if not team or not _is_team_member(team, current_user):
        return error_response("Team not found or access denied", 404)

    activities = list(
        mongo.db.activities.find({'team': ObjectId(team_id)})
        .sort('created_at', -1)
        .limit(50)
    )
    return success_response(data={'activities': [serialize_doc(a) for a in activities]})


def _is_team_member(team: dict, user) -> bool:
    """Check if user is team owner or member."""
    if user.get('role') == 'admin':
        return True
    user_id = user['_id'] if isinstance(user, dict) else user
    if str(team.get('owner')) == str(user_id):
        return True
    return any(str(m.get('user')) == str(user_id) for m in team.get('members', []))


def _is_team_manager(team: dict, user) -> bool:
    """Check if user is team owner/admin or has manager role in team."""
    if user.get('role') == 'admin':
        return True
    user_id = user['_id'] if isinstance(user, dict) else user
    if str(team.get('owner')) == str(user_id):
        return True
    for m in team.get('members', []):
        if str(m.get('user')) == str(user_id) and m.get('role') == 'manager':
            return True
    return False
