"""Security utilities: password validation, token generation."""
import secrets
import string
import re
import hashlib


def validate_password_strength(password: str) -> dict:
    """
    Validate password meets security requirements.
    Returns dict with 'valid' bool and 'errors' list.
    """
    errors = []

    if len(password) < 8:
        errors.append("Password must be at least 8 characters long")
    if not re.search(r'[A-Z]', password):
        errors.append("Password must contain at least one uppercase letter")
    if not re.search(r'[a-z]', password):
        errors.append("Password must contain at least one lowercase letter")
    if not re.search(r'\d', password):
        errors.append("Password must contain at least one number")
    if not re.search(r'[!@#$%^&*()_+\-=\[\]{};\':"\\|,.<>\/?]', password):
        errors.append("Password must contain at least one special character")

    return {'valid': len(errors) == 0, 'errors': errors}


def generate_secure_token(length: int = 64) -> str:
    """Generate a cryptographically secure URL-safe token."""
    return secrets.token_urlsafe(length)


def hash_token(token: str) -> str:
    """Hash a token for secure storage (for refresh tokens)."""
    return hashlib.sha256(token.encode()).hexdigest()


def allowed_file(filename: str, allowed_extensions: set) -> bool:
    """Check if file extension is allowed."""
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in allowed_extensions


def sanitize_filename(filename: str) -> str:
    """Remove dangerous characters from filename."""
    # Keep only alphanumeric, dots, hyphens, underscores
    safe = re.sub(r'[^\w\.\-]', '_', filename)
    return safe[:255]  # Max filename length


def validate_email(email: str) -> bool:
    """Basic email format validation."""
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return bool(re.match(pattern, email))
