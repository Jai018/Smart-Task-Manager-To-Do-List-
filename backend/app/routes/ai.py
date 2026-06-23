"""AI routes: task breakdown, priority prediction, chat assistant, insights."""
from flask import Blueprint, request

from app.extensions import mongo, limiter
from app.middleware.jwt_required import jwt_required_custom
from app.services.ai_service import (
    breakdown_task, predict_priority,
    get_productivity_insights, chat_with_assistant
)
from app.utils.helpers import utc_now, success_response, error_response

ai_bp = Blueprint('ai', __name__)


@ai_bp.route('/breakdown', methods=['POST'])
@jwt_required_custom
@limiter.limit("30 per hour")
def ai_breakdown(current_user):
    """AI-powered task breakdown into subtasks."""
    data = request.get_json()
    title = data.get('title', '').strip()
    description = data.get('description', '').strip()

    if not title:
        return error_response("Task title is required")

    subtasks = breakdown_task(title, description)
    if not subtasks:
        return error_response("AI could not generate a breakdown. Please try again.", 503)

    return success_response(data={'subtasks': subtasks})


@ai_bp.route('/priority', methods=['POST'])
@jwt_required_custom
@limiter.limit("50 per hour")
def ai_priority(current_user):
    """AI-powered priority prediction for a task."""
    data = request.get_json()
    title = data.get('title', '').strip()
    description = data.get('description', '').strip()

    if not title:
        return error_response("Task title is required")

    result = predict_priority(title, description)
    return success_response(data=result)


@ai_bp.route('/chat', methods=['POST'])
@jwt_required_custom
@limiter.limit("20 per hour")
def ai_chat(current_user):
    """AI chat assistant for task-related questions."""
    data = request.get_json()
    message = data.get('message', '').strip()

    if not message:
        return error_response("Message is required")
    if len(message) > 500:
        return error_response("Message too long (max 500 characters)")

    user_id = current_user['_id']
    now = utc_now()

    # Build context from user's tasks
    from app.extensions import mongo as db_ext
    tasks = list(db_ext.db.tasks.find(
        {'$or': [{'creator': user_id}, {'assignees': user_id}]},
        {'title': 1, 'status': 1, 'priority': 1, 'due_date': 1, 'category': 1}
    ).limit(50))

    # Serialize for AI context
    task_context = []
    for t in tasks:
        task_context.append({
            'title': t.get('title'),
            'status': t.get('status'),
            'priority': t.get('priority'),
            'category': t.get('category'),
            'due_date': t.get('due_date').isoformat() if t.get('due_date') else None
        })

    context = {
        'current_date': now.isoformat(),
        'user_name': current_user['name'],
        'tasks': task_context,
        'total_tasks': len(task_context)
    }

    reply = chat_with_assistant(message, context)
    return success_response(data={'reply': reply})


@ai_bp.route('/insights', methods=['GET'])
@jwt_required_custom
@limiter.limit("10 per hour")
def ai_insights(current_user):
    """Get AI-powered productivity insights."""
    user_id = current_user['_id']
    from app.extensions import mongo as db_ext
    from datetime import timedelta

    now = utc_now()
    thirty_days_ago = now - timedelta(days=30)

    total = db_ext.db.tasks.count_documents({'creator': user_id})
    completed = db_ext.db.tasks.count_documents({'creator': user_id, 'status': 'completed'})
    overdue = db_ext.db.tasks.count_documents({
        'creator': user_id,
        'due_date': {'$lt': now},
        'status': {'$ne': 'completed'}
    })

    # Most productive day (day with most completions)
    pipeline = [
        {'$match': {'creator': user_id, 'status': 'completed', 'updated_at': {'$gte': thirty_days_ago}}},
        {'$group': {
            '_id': {'$dayOfWeek': '$updated_at'},
            'count': {'$sum': 1}
        }},
        {'$sort': {'count': -1}},
        {'$limit': 1}
    ]
    day_result = list(db_ext.db.tasks.aggregate(pipeline))
    day_map = {1: 'Sunday', 2: 'Monday', 3: 'Tuesday', 4: 'Wednesday', 5: 'Thursday', 6: 'Friday', 7: 'Saturday'}
    most_active_day = day_map.get(day_result[0]['_id'], 'Unknown') if day_result else 'Unknown'

    # High priority completion
    high_total = db_ext.db.tasks.count_documents({'creator': user_id, 'priority': 'high'})
    high_completed = db_ext.db.tasks.count_documents({'creator': user_id, 'priority': 'high', 'status': 'completed'})

    stats = {
        'total_tasks': total,
        'completed_tasks': completed,
        'overdue_tasks': overdue,
        'completion_rate': round(completed / total * 100, 1) if total > 0 else 0,
        'most_active_day': most_active_day,
        'avg_tasks_per_day': round(total / 30, 1),
        'high_priority_completion': round(high_completed / high_total * 100, 1) if high_total > 0 else 0
    }

    insights = get_productivity_insights(stats)
    return success_response(data={'insights': insights, 'stats': stats})
