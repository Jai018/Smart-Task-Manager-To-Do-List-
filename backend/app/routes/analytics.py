"""Analytics routes: dashboard stats, productivity trends, reports."""
from datetime import timedelta
from flask import Blueprint, request
from bson import ObjectId

from app.extensions import mongo
from app.middleware.jwt_required import jwt_required_custom
from app.utils.helpers import serialize_doc, utc_now, success_response, error_response, is_valid_object_id

analytics_bp = Blueprint('analytics', __name__)


@analytics_bp.route('/overview', methods=['GET'])
@jwt_required_custom
def get_overview(current_user):
    """Get dashboard overview stats for current user."""
    user_id = current_user['_id']
    now = utc_now()

    # Task counts
    base_query = {'$or': [{'creator': user_id}, {'assignees': user_id}]}

    total = mongo.db.tasks.count_documents(base_query)
    completed = mongo.db.tasks.count_documents({**base_query, 'status': 'completed'})
    in_progress = mongo.db.tasks.count_documents({**base_query, 'status': 'in_progress'})
    todo = mongo.db.tasks.count_documents({**base_query, 'status': 'todo'})
    review = mongo.db.tasks.count_documents({**base_query, 'status': 'review'})
    overdue = mongo.db.tasks.count_documents({
        **base_query,
        'due_date': {'$lt': now},
        'status': {'$ne': 'completed'}
    })

    completion_rate = round((completed / total * 100), 1) if total > 0 else 0

    # Priority breakdown
    high_priority = mongo.db.tasks.count_documents({**base_query, 'priority': 'high'})
    medium_priority = mongo.db.tasks.count_documents({**base_query, 'priority': 'medium'})
    low_priority = mongo.db.tasks.count_documents({**base_query, 'priority': 'low'})

    # Today's tasks
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    today_end = now.replace(hour=23, minute=59, second=59)
    due_today = mongo.db.tasks.count_documents({
        **base_query,
        'due_date': {'$gte': today_start, '$lte': today_end},
        'status': {'$ne': 'completed'}
    })

    return success_response(data={
        'total_tasks': total,
        'completed_tasks': completed,
        'in_progress_tasks': in_progress,
        'todo_tasks': todo,
        'review_tasks': review,
        'overdue_tasks': overdue,
        'due_today': due_today,
        'completion_rate': completion_rate,
        'priority_breakdown': {
            'high': high_priority,
            'medium': medium_priority,
            'low': low_priority
        }
    })


@analytics_bp.route('/productivity', methods=['GET'])
@jwt_required_custom
def get_productivity(current_user):
    """Get productivity trends over the last 30 days."""
    user_id = current_user['_id']
    now = utc_now()
    thirty_days_ago = now - timedelta(days=30)

    pipeline = [
        {
            '$match': {
                '$or': [{'creator': user_id}, {'assignees': user_id}],
                'created_at': {'$gte': thirty_days_ago}
            }
        },
        {
            '$group': {
                '_id': {
                    '$dateToString': {'format': '%Y-%m-%d', 'date': '$created_at'}
                },
                'created': {'$sum': 1},
                'completed': {
                    '$sum': {'$cond': [{'$eq': ['$status', 'completed']}, 1, 0]}
                }
            }
        },
        {'$sort': {'_id': 1}}
    ]

    results = list(mongo.db.tasks.aggregate(pipeline))
    return success_response(data={'trends': results})


@analytics_bp.route('/weekly', methods=['GET'])
@jwt_required_custom
def get_weekly_report(current_user):
    """Get this week's task report."""
    user_id = current_user['_id']
    now = utc_now()
    week_start = now - timedelta(days=now.weekday())
    week_start = week_start.replace(hour=0, minute=0, second=0, microsecond=0)

    pipeline = [
        {
            '$match': {
                '$or': [{'creator': user_id}, {'assignees': user_id}],
                'created_at': {'$gte': week_start}
            }
        },
        {
            '$group': {
                '_id': '$status',
                'count': {'$sum': 1}
            }
        }
    ]

    results = list(mongo.db.tasks.aggregate(pipeline))
    status_map = {r['_id']: r['count'] for r in results}

    # Category breakdown this week
    category_pipeline = [
        {'$match': {'$or': [{'creator': user_id}, {'assignees': user_id}], 'created_at': {'$gte': week_start}}},
        {'$group': {'_id': '$category', 'count': {'$sum': 1}}},
        {'$sort': {'count': -1}}
    ]
    categories = list(mongo.db.tasks.aggregate(category_pipeline))

    return success_response(data={
        'week_start': week_start.isoformat(),
        'status_breakdown': status_map,
        'category_breakdown': categories
    })


@analytics_bp.route('/monthly', methods=['GET'])
@jwt_required_custom
def get_monthly_report(current_user):
    """Get monthly task report grouped by week."""
    user_id = current_user['_id']
    now = utc_now()
    thirty_days_ago = now - timedelta(days=30)

    pipeline = [
        {
            '$match': {
                '$or': [{'creator': user_id}, {'assignees': user_id}],
                'created_at': {'$gte': thirty_days_ago}
            }
        },
        {
            '$group': {
                '_id': {
                    'week': {'$week': '$created_at'},
                    'year': {'$year': '$created_at'}
                },
                'created': {'$sum': 1},
                'completed': {
                    '$sum': {'$cond': [{'$eq': ['$status', 'completed']}, 1, 0]}
                },
                'high_priority': {
                    '$sum': {'$cond': [{'$eq': ['$priority', 'high']}, 1, 0]}
                }
            }
        },
        {'$sort': {'_id.year': 1, '_id.week': 1}}
    ]

    results = list(mongo.db.tasks.aggregate(pipeline))
    return success_response(data={'monthly_data': results})


@analytics_bp.route('/team/<team_id>', methods=['GET'])
@jwt_required_custom
def get_team_analytics(current_user, team_id):
    """Get team performance analytics."""
    if not is_valid_object_id(team_id):
        return error_response("Invalid team ID", 400)

    team = mongo.db.teams.find_one({'_id': ObjectId(team_id)})
    if not team:
        return error_response("Team not found", 404)

    # Per-member task completion
    pipeline = [
        {'$match': {'team': ObjectId(team_id)}},
        {'$unwind': '$assignees'},
        {
            '$group': {
                '_id': '$assignees',
                'total': {'$sum': 1},
                'completed': {
                    '$sum': {'$cond': [{'$eq': ['$status', 'completed']}, 1, 0]}
                }
            }
        }
    ]

    member_stats = list(mongo.db.tasks.aggregate(pipeline))
    # Enrich with user names
    for stat in member_stats:
        user = mongo.db.users.find_one({'_id': stat['_id']}, {'name': 1, 'avatar': 1})
        if user:
            stat['name'] = user.get('name', 'Unknown')
            stat['avatar'] = user.get('avatar', '')
            stat['_id'] = str(stat['_id'])
        stat['completion_rate'] = round(stat['completed'] / stat['total'] * 100, 1) if stat['total'] > 0 else 0

    return success_response(data={
        'team_name': team['name'],
        'member_performance': member_stats,
        'total_tasks': mongo.db.tasks.count_documents({'team': ObjectId(team_id)}),
        'completed_tasks': mongo.db.tasks.count_documents({'team': ObjectId(team_id), 'status': 'completed'})
    })
