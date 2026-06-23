"""Role-Based Access Control (RBAC) decorators."""
from functools import wraps
from flask import jsonify

# Role hierarchy: admin > manager > user
ROLE_HIERARCHY = {'admin': 3, 'manager': 2, 'user': 1}


def role_required(*allowed_roles):
    """
    Decorator that checks if the current user has one of the allowed roles.
    Must be used AFTER jwt_required_custom decorator.
    
    Usage:
        @jwt_required_custom
        @role_required('admin', 'manager')
        def my_route(current_user):
            ...
    """
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            current_user = kwargs.get('current_user')
            if not current_user:
                return jsonify({'error': 'Authentication required'}), 401

            user_role = current_user.get('role', 'user')
            if user_role not in allowed_roles:
                return jsonify({
                    'error': 'Insufficient permissions',
                    'required_roles': list(allowed_roles),
                    'your_role': user_role
                }), 403

            return fn(*args, **kwargs)
        return wrapper
    return decorator


def minimum_role(min_role: str):
    """
    Decorator that checks if user has at least the minimum role level.
    
    Usage:
        @jwt_required_custom
        @minimum_role('manager')
        def my_route(current_user):
            ...
    """
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            current_user = kwargs.get('current_user')
            if not current_user:
                return jsonify({'error': 'Authentication required'}), 401

            user_role = current_user.get('role', 'user')
            user_level = ROLE_HIERARCHY.get(user_role, 0)
            required_level = ROLE_HIERARCHY.get(min_role, 0)

            if user_level < required_level:
                return jsonify({
                    'error': f'This action requires at least {min_role} role',
                    'your_role': user_role
                }), 403

            return fn(*args, **kwargs)
        return wrapper
    return decorator
