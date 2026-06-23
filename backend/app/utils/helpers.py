"""General helper utilities."""
from datetime import datetime, timezone
from bson import ObjectId
import pytz


def utc_now() -> datetime:
    """Return current UTC datetime (timezone-aware)."""
    return datetime.now(timezone.utc)


def serialize_doc(doc: dict) -> dict:
    """
    Recursively convert MongoDB document to JSON-serializable dict.
    Converts ObjectId → str, datetime → ISO string.
    """
    if doc is None:
        return None
    result = {}
    for key, value in doc.items():
        if isinstance(value, ObjectId):
            result[key] = str(value)
        elif isinstance(value, datetime):
            result[key] = value.isoformat()
        elif isinstance(value, list):
            result[key] = [serialize_doc(item) if isinstance(item, dict) else
                           (str(item) if isinstance(item, ObjectId) else item)
                           for item in value]
        elif isinstance(value, dict):
            result[key] = serialize_doc(value)
        else:
            result[key] = value
    return result


def paginate(query_result, page: int, per_page: int) -> dict:
    """Paginate a MongoDB cursor."""
    total = query_result.count()
    items = list(query_result.skip((page - 1) * per_page).limit(per_page))
    return {
        'items': [serialize_doc(item) for item in items],
        'total': total,
        'page': page,
        'per_page': per_page,
        'pages': (total + per_page - 1) // per_page
    }


def success_response(data=None, message="Success", status_code=200):
    """Standard success response."""
    response = {'success': True, 'message': message}
    if data is not None:
        response['data'] = data
    return response, status_code


def error_response(message="An error occurred", status_code=400, errors=None):
    """Standard error response."""
    response = {'success': False, 'error': message}
    if errors:
        response['errors'] = errors
    return response, status_code


def is_valid_object_id(oid: str) -> bool:
    """Check if string is a valid MongoDB ObjectId."""
    try:
        ObjectId(oid)
        return True
    except Exception:
        return False
