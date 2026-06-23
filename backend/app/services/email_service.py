"""Email service using Flask-Mail."""
from flask import current_app, render_template_string
from flask_mail import Message
from app.extensions import mail


EMAIL_VERIFY_TEMPLATE = """
<!DOCTYPE html>
<html>
<head><style>
body { font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 20px; }
.container { max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; padding: 40px; }
.header { background: linear-gradient(135deg, #6366f1, #8b5cf6); color: white; padding: 30px; border-radius: 8px; text-align: center; margin-bottom: 30px; }
.btn { display: inline-block; background: linear-gradient(135deg, #6366f1, #8b5cf6); color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: bold; margin: 20px 0; }
.footer { color: #999; font-size: 12px; margin-top: 30px; text-align: center; }
</style></head>
<body>
<div class="container">
  <div class="header">
    <h1>✅ Verify Your Email</h1>
    <p>Welcome to Smart Task Manager!</p>
  </div>
  <p>Hi <strong>{{ name }}</strong>,</p>
  <p>Thank you for registering! Click the button below to verify your email address and activate your account.</p>
  <div style="text-align: center;">
    <a href="{{ verify_url }}" class="btn">Verify Email Address</a>
  </div>
  <p>This link will expire in <strong>24 hours</strong>.</p>
  <p>If you didn't create an account, you can safely ignore this email.</p>
  <div class="footer">
    <p>© 2024 Smart Task Manager. All rights reserved.</p>
    <p>If the button doesn't work, copy this link: {{ verify_url }}</p>
  </div>
</div>
</body>
</html>
"""

PASSWORD_RESET_TEMPLATE = """
<!DOCTYPE html>
<html>
<head><style>
body { font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 20px; }
.container { max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; padding: 40px; }
.header { background: linear-gradient(135deg, #ef4444, #f97316); color: white; padding: 30px; border-radius: 8px; text-align: center; margin-bottom: 30px; }
.btn { display: inline-block; background: linear-gradient(135deg, #ef4444, #f97316); color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: bold; margin: 20px 0; }
.footer { color: #999; font-size: 12px; margin-top: 30px; text-align: center; }
.warning { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; border-radius: 4px; }
</style></head>
<body>
<div class="container">
  <div class="header">
    <h1>🔐 Reset Your Password</h1>
    <p>Smart Task Manager</p>
  </div>
  <p>Hi <strong>{{ name }}</strong>,</p>
  <p>We received a request to reset your password. Click below to choose a new password.</p>
  <div style="text-align: center;">
    <a href="{{ reset_url }}" class="btn">Reset Password</a>
  </div>
  <div class="warning">
    <strong>⚠️ This link expires in 1 hour.</strong> If you didn't request this, please ignore this email.
  </div>
  <div class="footer">
    <p>© 2024 Smart Task Manager. All rights reserved.</p>
    <p>If the button doesn't work, copy this link: {{ reset_url }}</p>
  </div>
</div>
</body>
</html>
"""

TEAM_INVITE_TEMPLATE = """
<!DOCTYPE html>
<html>
<head><style>
body { font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 20px; }
.container { max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; padding: 40px; }
.header { background: linear-gradient(135deg, #10b981, #059669); color: white; padding: 30px; border-radius: 8px; text-align: center; margin-bottom: 30px; }
.btn { display: inline-block; background: linear-gradient(135deg, #10b981, #059669); color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: bold; margin: 20px 0; }
.footer { color: #999; font-size: 12px; margin-top: 30px; text-align: center; }
</style></head>
<body>
<div class="container">
  <div class="header">
    <h1>🤝 You're Invited!</h1>
    <p>Join a team on Smart Task Manager</p>
  </div>
  <p>Hi there!</p>
  <p><strong>{{ inviter_name }}</strong> has invited you to join the team <strong>{{ team_name }}</strong>.</p>
  <div style="text-align: center;">
    <a href="{{ invite_url }}" class="btn">Accept Invitation</a>
  </div>
  <div class="footer">
    <p>© 2024 Smart Task Manager. All rights reserved.</p>
  </div>
</div>
</body>
</html>
"""


def send_verification_email(user_email: str, user_name: str, token: str):
    """Send email verification link."""
    frontend_url = current_app.config['FRONTEND_URL']
    verify_url = f"{frontend_url}/verify-email/{token}"
    html_body = render_template_string(
        EMAIL_VERIFY_TEMPLATE,
        name=user_name,
        verify_url=verify_url
    )
    _send_email(
        to=user_email,
        subject="✅ Verify Your Email - Smart Task Manager",
        html_body=html_body
    )


def send_password_reset_email(user_email: str, user_name: str, token: str):
    """Send password reset link."""
    frontend_url = current_app.config['FRONTEND_URL']
    reset_url = f"{frontend_url}/reset-password/{token}"
    html_body = render_template_string(
        PASSWORD_RESET_TEMPLATE,
        name=user_name,
        reset_url=reset_url
    )
    _send_email(
        to=user_email,
        subject="🔐 Reset Your Password - Smart Task Manager",
        html_body=html_body
    )


def send_team_invite_email(member_email: str, inviter_name: str, team_name: str, invite_code: str):
    """Send team invitation email."""
    frontend_url = current_app.config['FRONTEND_URL']
    invite_url = f"{frontend_url}/join-team/{invite_code}"
    html_body = render_template_string(
        TEAM_INVITE_TEMPLATE,
        inviter_name=inviter_name,
        team_name=team_name,
        invite_url=invite_url
    )
    _send_email(
        to=member_email,
        subject=f"🤝 {inviter_name} invited you to join {team_name}",
        html_body=html_body
    )


def _send_email(to: str, subject: str, html_body: str):
    """Internal helper to send an email."""
    try:
        msg = Message(
            subject=subject,
            recipients=[to],
            html=html_body,
            sender=current_app.config['MAIL_DEFAULT_SENDER']
        )
        mail.send(msg)
    except Exception as e:
        current_app.logger.error(f"Failed to send email to {to}: {e}")
        # In production, add to a retry queue
        raise
