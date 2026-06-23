"""Task management routes: CRUD, filters, search, comments, attachments."""
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify, current_app
from bson import ObjectId
import gridfs

from app.extensions import mongo, limiter
from app.middleware.jwt_required import jwt_required_custom
from app.middleware.role_required import role_required
from app.utils.helpers import serialize_doc, utc_now, success_response, error_response, is_valid_object_id
from app.utils.security import allowed_file, sanitize_filename

tasks_bp = Blueprint('tasks', __name__)
tasks_bp.strict_slashes = False

VALID_STATUSES = ['todo', 'in_progress', 'review', 'completed']
VALID_PRIORITIES = ['high', 'medium', 'low']
VALID_CATEGORIES = ['work', 'personal', 'college', 'learning', 'other']
VALID_RECURRENCE = ['daily', 'weekly', 'monthly']


# ─────────────────────────────────────────────
# LIST / SEARCH TASKS
# ─────────────────────────────────────────────

@tasks_bp.route('/', methods=['GET'])
@jwt_required_custom
def get_tasks(current_user):
    """Get all tasks for current user with filtering, sorting, pagination."""
    user_id = current_user['_id']
    query = {
        '$and': [
            {
                '$or': [
                    {'creator': user_id},
                    {'assignees': user_id}
                ]
            }
        ]
    }

    # Search query
    if q := request.args.get('q'):
        query['$and'].append({
            '$or': [
                {'title': {'$regex': q, '$options': 'i'}},
                {'description': {'$regex': q, '$options': 'i'}}
            ]
        })

    # Filters
    if status := request.args.get('status'):
        if status in VALID_STATUSES:
            query['status'] = status

    if priority := request.args.get('priority'):
        if priority in VALID_PRIORITIES:
            query['priority'] = priority

    if category := request.args.get('category'):
        if category in VALID_CATEGORIES:
            query['category'] = category

    if team_id := request.args.get('team_id'):
        if is_valid_object_id(team_id):
            query['team'] = ObjectId(team_id)

    if due_from := request.args.get('due_from'):
        try:
            query.setdefault('due_date', {})['$gte'] = datetime.fromisoformat(due_from)
        except ValueError:
            pass

    if due_to := request.args.get('due_to'):
        try:
            query.setdefault('due_date', {})['$lte'] = datetime.fromisoformat(due_to)
        except ValueError:
            pass

    if overdue := request.args.get('overdue'):
        if overdue.lower() == 'true':
            query['due_date'] = {'$lt': utc_now()}
            query['status'] = {'$ne': 'completed'}

    # Sorting
    sort_field = request.args.get('sort', 'created_at')
    sort_dir = -1 if request.args.get('order', 'desc') == 'desc' else 1
    sort_map = {
        'created_at': 'created_at',
        'due_date': 'due_date',
        'priority': 'priority',
        'title': 'title'
    }
    sort_by = sort_map.get(sort_field, 'created_at')

    # Pagination
    page = max(1, int(request.args.get('page', 1)))
    per_page = min(100, max(1, int(request.args.get('per_page', 20))))

    total = mongo.db.tasks.count_documents(query)
    tasks = list(
        mongo.db.tasks.find(query)
        .sort(sort_by, sort_dir)
        .skip((page - 1) * per_page)
        .limit(per_page)
    )

    return success_response(data={
        'tasks': [serialize_doc(t) for t in tasks],
        'total': total,
        'page': page,
        'per_page': per_page,
        'pages': (total + per_page - 1) // per_page
    })


@tasks_bp.route('/search', methods=['GET'])
@jwt_required_custom
def search_tasks(current_user):
    """Full-text search across task titles and descriptions."""
    query_text = request.args.get('q', '').strip()
    if not query_text:
        return error_response("Search query is required")

    user_id = current_user['_id']
    results = list(mongo.db.tasks.find({
        '$text': {'$search': query_text},
        '$or': [{'creator': user_id}, {'assignees': user_id}]
    }, {'score': {'$meta': 'textScore'}}).sort([('score', {'$meta': 'textScore'})]).limit(50))

    return success_response(data={'tasks': [serialize_doc(t) for t in results], 'count': len(results)})


@tasks_bp.route('/today', methods=['GET'])
@jwt_required_custom
def get_todays_tasks(current_user):
    """Get tasks due today."""
    now = utc_now()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    today_end = now.replace(hour=23, minute=59, second=59, microsecond=999999)

    user_id = current_user['_id']
    tasks = list(mongo.db.tasks.find({
        '$or': [{'creator': user_id}, {'assignees': user_id}],
        'due_date': {'$gte': today_start, '$lte': today_end},
        'status': {'$ne': 'completed'}
    }))

    return success_response(data={'tasks': [serialize_doc(t) for t in tasks]})


@tasks_bp.route('/overdue', methods=['GET'])
@jwt_required_custom
def get_overdue_tasks(current_user):
    """Get all overdue tasks."""
    user_id = current_user['_id']
    tasks = list(mongo.db.tasks.find({
        '$or': [{'creator': user_id}, {'assignees': user_id}],
        'due_date': {'$lt': utc_now()},
        'status': {'$ne': 'completed'}
    }))
    return success_response(data={'tasks': [serialize_doc(t) for t in tasks]})


# ─────────────────────────────────────────────
# CREATE TASK
# ─────────────────────────────────────────────

@tasks_bp.route('/', methods=['POST'])
@jwt_required_custom
def create_task(current_user):
    """Create a new task."""
    data = request.get_json()
    if not data:
        return error_response("Request body is required")

    title = data.get('title', '').strip()
    if not title:
        return error_response("Title is required")
    if len(title) > 200:
        return error_response("Title must be under 200 characters")

    # Parse due date
    due_date = None
    if due_date_str := data.get('due_date'):
        try:
            due_date = datetime.fromisoformat(due_date_str.replace('Z', '+00:00'))
        except ValueError:
            return error_response("Invalid due_date format. Use ISO 8601.")

    # Parse assignees
    assignees = []
    for uid in data.get('assignees', []):
        if is_valid_object_id(uid):
            assignees.append(ObjectId(uid))

    # Parse team
    team_id = None
    if team_id_str := data.get('team_id'):
        if is_valid_object_id(team_id_str):
            team_id = ObjectId(team_id_str)

    # Recurring config
    recurrence = None
    if data.get('is_recurring') and data.get('recurrence_frequency') in VALID_RECURRENCE:
        recurrence = {'frequency': data['recurrence_frequency'], 'next_occurrence': due_date}

    task = {
        'title': title,
        'description': data.get('description', '').strip(),
        'status': data.get('status', 'todo') if data.get('status') in VALID_STATUSES else 'todo',
        'priority': data.get('priority', 'medium') if data.get('priority') in VALID_PRIORITIES else 'medium',
        'category': data.get('category', 'work') if data.get('category') in VALID_CATEGORIES else 'work',
        'due_date': due_date,
        'creator': current_user['_id'],
        'assignees': assignees,
        'team': team_id,
        'attachments': [],
        'comments': [],
        'tags': data.get('tags', [])[:10],
        'is_recurring': bool(data.get('is_recurring', False)),
        'recurrence': recurrence,
        'ai_breakdown': data.get('ai_breakdown', []),
        'ai_priority_suggestion': data.get('ai_priority_suggestion'),
        'kanban_position': data.get('kanban_position', 0),
        'created_at': utc_now(),
        'updated_at': utc_now()
    }

    result = mongo.db.tasks.insert_one(task)

    # Log activity
    _log_activity(current_user['_id'], 'created task', 'task', result.inserted_id, {'title': title})

    task['_id'] = result.inserted_id
    return success_response(data={'task': serialize_doc(task)}, message="Task created successfully", status_code=201)


# ─────────────────────────────────────────────
# GET / UPDATE / DELETE SINGLE TASK
# ─────────────────────────────────────────────

@tasks_bp.route('/<task_id>', methods=['GET'])
@jwt_required_custom
def get_task(current_user, task_id):
    """Get a task by ID."""
    if not is_valid_object_id(task_id):
        return error_response("Invalid task ID", 400)

    task = mongo.db.tasks.find_one({'_id': ObjectId(task_id)})
    if not task:
        return error_response("Task not found", 404)

    # Authorization check
    user_id = current_user['_id']
    if not _can_access_task(task, user_id, current_user.get('role')):
        return error_response("Access denied", 403)

    return success_response(data={'task': serialize_doc(task)})


@tasks_bp.route('/<task_id>', methods=['PUT'])
@jwt_required_custom
def update_task(current_user, task_id):
    """Update a task."""
    if not is_valid_object_id(task_id):
        return error_response("Invalid task ID", 400)

    task = mongo.db.tasks.find_one({'_id': ObjectId(task_id)})
    if not task:
        return error_response("Task not found", 404)

    if not _can_modify_task(task, current_user):
        return error_response("You don't have permission to modify this task", 403)

    data = request.get_json()
    updates = {}
    allowed = ['title', 'description', 'status', 'priority', 'category', 'tags',
               'is_recurring', 'kanban_position', 'ai_breakdown']

    for field in allowed:
        if field in data:
            updates[field] = data[field]

    # Validate enum fields
    if 'status' in updates and updates['status'] not in VALID_STATUSES:
        return error_response(f"Invalid status. Must be one of: {VALID_STATUSES}")
    if 'priority' in updates and updates['priority'] not in VALID_PRIORITIES:
        return error_response(f"Invalid priority. Must be one of: {VALID_PRIORITIES}")

    if due_date_str := data.get('due_date'):
        try:
            updates['due_date'] = datetime.fromisoformat(due_date_str.replace('Z', '+00:00'))
        except ValueError:
            return error_response("Invalid due_date format")

    if assignees := data.get('assignees'):
        updates['assignees'] = [ObjectId(uid) for uid in assignees if is_valid_object_id(uid)]

    updates['updated_at'] = utc_now()

    mongo.db.tasks.update_one({'_id': ObjectId(task_id)}, {'$set': updates})

    # Log activity
    _log_activity(current_user['_id'], 'updated task', 'task', ObjectId(task_id), {'fields': list(updates.keys())})

    updated_task = mongo.db.tasks.find_one({'_id': ObjectId(task_id)})
    return success_response(data={'task': serialize_doc(updated_task)}, message="Task updated successfully")


@tasks_bp.route('/<task_id>', methods=['DELETE'])
@jwt_required_custom
def delete_task(current_user, task_id):
    """Delete a task."""
    if not is_valid_object_id(task_id):
        return error_response("Invalid task ID", 400)

    task = mongo.db.tasks.find_one({'_id': ObjectId(task_id)})
    if not task:
        return error_response("Task not found", 404)

    if not _can_modify_task(task, current_user):
        return error_response("You don't have permission to delete this task", 403)

    mongo.db.tasks.delete_one({'_id': ObjectId(task_id)})
    # Also delete comments
    mongo.db.comments.delete_many({'task': ObjectId(task_id)})

    _log_activity(current_user['_id'], 'deleted task', 'task', ObjectId(task_id), {'title': task.get('title')})

    return success_response(message="Task deleted successfully")


# ─────────────────────────────────────────────
# STATUS / PRIORITY QUICK UPDATES
# ─────────────────────────────────────────────

@tasks_bp.route('/<task_id>/status', methods=['PATCH'])
@jwt_required_custom
def update_task_status(current_user, task_id):
    """Quick status update (for Kanban drag-and-drop)."""
    if not is_valid_object_id(task_id):
        return error_response("Invalid task ID", 400)

    data = request.get_json()
    new_status = data.get('status')

    if new_status not in VALID_STATUSES:
        return error_response(f"Invalid status. Must be one of: {VALID_STATUSES}")

    task = mongo.db.tasks.find_one({'_id': ObjectId(task_id)})
    if not task:
        return error_response("Task not found", 404)

    if not _can_access_task(task, current_user['_id'], current_user.get('role')):
        return error_response("Access denied", 403)

    mongo.db.tasks.update_one(
        {'_id': ObjectId(task_id)},
        {'$set': {'status': new_status, 'updated_at': utc_now()}}
    )

    _log_activity(current_user['_id'], f'moved task to {new_status}', 'task', ObjectId(task_id), {})

    return success_response(message=f"Task status updated to {new_status}")


# ─────────────────────────────────────────────
# COMMENTS
# ─────────────────────────────────────────────

@tasks_bp.route('/<task_id>/comments', methods=['GET'])
@jwt_required_custom
def get_comments(current_user, task_id):
    """Get all comments for a task."""
    if not is_valid_object_id(task_id):
        return error_response("Invalid task ID", 400)

    comments = list(mongo.db.comments.find({'task': ObjectId(task_id)}).sort('created_at', 1))
    return success_response(data={'comments': [serialize_doc(c) for c in comments]})


@tasks_bp.route('/<task_id>/comments', methods=['POST'])
@jwt_required_custom
def add_comment(current_user, task_id):
    """Add a comment to a task."""
    if not is_valid_object_id(task_id):
        return error_response("Invalid task ID", 400)

    task = mongo.db.tasks.find_one({'_id': ObjectId(task_id)})
    if not task:
        return error_response("Task not found", 404)

    data = request.get_json()
    content = data.get('content', '').strip()
    if not content:
        return error_response("Comment content is required")
    if len(content) > 2000:
        return error_response("Comment must be under 2000 characters")

    comment = {
        'task': ObjectId(task_id),
        'author': current_user['_id'],
        'author_name': current_user['name'],
        'author_avatar': current_user.get('avatar', ''),
        'content': content,
        'created_at': utc_now(),
        'updated_at': utc_now()
    }

    result = mongo.db.comments.insert_one(comment)
    mongo.db.tasks.update_one(
        {'_id': ObjectId(task_id)},
        {'$push': {'comments': result.inserted_id}, '$set': {'updated_at': utc_now()}}
    )

    comment['_id'] = result.inserted_id
    return success_response(data={'comment': serialize_doc(comment)}, status_code=201)


@tasks_bp.route('/<task_id>/comments/<comment_id>', methods=['DELETE'])
@jwt_required_custom
def delete_comment(current_user, task_id, comment_id):
    """Delete a comment."""
    if not is_valid_object_id(comment_id):
        return error_response("Invalid comment ID", 400)

    comment = mongo.db.comments.find_one({'_id': ObjectId(comment_id), 'task': ObjectId(task_id)})
    if not comment:
        return error_response("Comment not found", 404)

    # Only author or admin can delete
    if str(comment['author']) != str(current_user['_id']) and current_user.get('role') != 'admin':
        return error_response("You can only delete your own comments", 403)

    mongo.db.comments.delete_one({'_id': ObjectId(comment_id)})
    mongo.db.tasks.update_one(
        {'_id': ObjectId(task_id)},
        {'$pull': {'comments': ObjectId(comment_id)}}
    )

    return success_response(message="Comment deleted")


# ─────────────────────────────────────────────
# FILE ATTACHMENTS
# ─────────────────────────────────────────────

@tasks_bp.route('/<task_id>/attachments', methods=['POST'])
@jwt_required_custom
def upload_attachment(current_user, task_id):
    """Upload a file attachment to a task."""
    if not is_valid_object_id(task_id):
        return error_response("Invalid task ID", 400)

    task = mongo.db.tasks.find_one({'_id': ObjectId(task_id)})
    if not task:
        return error_response("Task not found", 404)

    if not _can_access_task(task, current_user['_id'], current_user.get('role')):
        return error_response("Access denied", 403)

    if 'file' not in request.files:
        return error_response("No file provided")

    file = request.files['file']
    if file.filename == '':
        return error_response("No file selected")

    allowed_exts = current_app.config.get('ALLOWED_EXTENSIONS', set())
    if not allowed_file(file.filename, allowed_exts):
        return error_response(f"File type not allowed. Allowed: {', '.join(allowed_exts)}")

    safe_name = sanitize_filename(file.filename)
    fs = gridfs.GridFS(mongo.db)
    file_id = fs.put(
        file.read(),
        filename=safe_name,
        content_type=file.content_type,
        uploaded_by=str(current_user['_id'])
    )

    attachment = {
        'file_id': file_id,
        'filename': safe_name,
        'file_type': file.content_type,
        'uploaded_at': utc_now(),
        'uploaded_by': current_user['_id']
    }

    mongo.db.tasks.update_one(
        {'_id': ObjectId(task_id)},
        {'$push': {'attachments': attachment}, '$set': {'updated_at': utc_now()}}
    )

    return success_response(data={'attachment': serialize_doc(attachment)}, status_code=201)


@tasks_bp.route('/<task_id>/attachments/<file_id>', methods=['DELETE'])
@jwt_required_custom
def delete_attachment(current_user, task_id, file_id):
    """Delete an attachment from a task."""
    if not is_valid_object_id(task_id) or not is_valid_object_id(file_id):
        return error_response("Invalid ID", 400)

    task = mongo.db.tasks.find_one({'_id': ObjectId(task_id)})
    if not task:
        return error_response("Task not found", 404)

    if not _can_modify_task(task, current_user):
        return error_response("Access denied", 403)

    fs = gridfs.GridFS(mongo.db)
    try:
        fs.delete(ObjectId(file_id))
    except Exception:
        pass

    mongo.db.tasks.update_one(
        {'_id': ObjectId(task_id)},
        {'$pull': {'attachments': {'file_id': ObjectId(file_id)}}}
    )

    return success_response(message="Attachment deleted")


# ─────────────────────────────────────────────
# HELPERS
# ─────────────────────────────────────────────

def _can_access_task(task: dict, user_id, role: str) -> bool:
    """Check if user can read a task."""
    if role == 'admin':
        return True
    return (task.get('creator') == user_id or
            user_id in task.get('assignees', []))


def _can_modify_task(task: dict, current_user: dict) -> bool:
    """Check if user can modify/delete a task."""
    role = current_user.get('role', 'user')
    if role == 'admin':
        return True
    if role == 'manager':
        return True
    return str(task.get('creator')) == str(current_user['_id'])


def _log_activity(user_id, action: str, entity_type: str, entity_id, metadata: dict):
    """Log user activity."""
    try:
        mongo.db.activities.insert_one({
            'user': user_id,
            'action': action,
            'entity_type': entity_type,
            'entity_id': entity_id,
            'metadata': metadata,
            'created_at': utc_now()
        })
    except Exception:
        pass
