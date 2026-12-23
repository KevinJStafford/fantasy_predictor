"""Checks that keep automated signups from creating accounts."""
import re
import threading
import time
from collections import defaultdict, deque

from flask import current_app, request

from models import User

EMAIL_RE = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')
GMAIL_DOMAINS = {'gmail.com', 'googlemail.com'}
MIN_PASSWORD_LENGTH = 5
MAX_PASSWORD_LENGTH = 72
MIN_FORM_FILL_MS = 1500
RATE_LIMIT_WINDOW_SEC = 60 * 60
RATE_LIMIT_MAX = 8
HONEYPOT_FIELDS = ('website', 'company', 'hp_field')

_rate_lock = threading.Lock()
_rate_hits = defaultdict(deque)


def normalize_email(email):
    return (email or '').strip().lower()


def canonical_email(email):
    """Gmail ignores dots, so treat dotted aliases as the same inbox. Keep +tags."""
    normalized = normalize_email(email)
    if '@' not in normalized:
        return normalized
    local, _, domain = normalized.partition('@')
    if domain in GMAIL_DOMAINS:
        local = local.replace('.', '')
        domain = 'gmail.com'
    return f'{local}@{domain}'


def looks_like_bot_email(email):
    """The current campaign uses Gmail addresses with many inserted dots."""
    normalized = normalize_email(email)
    if '@' not in normalized:
        return False
    local, _, domain = normalized.partition('@')
    if domain not in GMAIL_DOMAINS:
        return False
    if local.count('.') >= 3:
        return True
    parts = [part for part in local.split('.') if part]
    return sum(1 for part in parts if len(part) == 1) >= 3


def email_is_registered(email):
    """True if this address, or a dotted Gmail alias of it, already has a row."""
    normalized = normalize_email(email)
    if not normalized:
        return False
    if User.query.filter(User.email.ilike(normalized)).first():
        return True
    target = canonical_email(normalized)
    if '@' not in target:
        return False
    _, _, domain = target.partition('@')
    if domain != 'gmail.com':
        return False
    candidates = User.query.filter(
        User.email.ilike('%@gmail.com') | User.email.ilike('%@googlemail.com')
    ).all()
    return any(canonical_email(user.email) == target for user in candidates)


def _client_ip():
    forwarded = (request.headers.get('X-Forwarded-For') or '').split(',')[0].strip()
    return forwarded or (request.remote_addr or 'unknown')


def _rate_limited(ip, now):
    cutoff = now - RATE_LIMIT_WINDOW_SEC
    with _rate_lock:
        hits = _rate_hits[ip]
        while hits and hits[0] < cutoff:
            hits.popleft()
        if len(hits) >= RATE_LIMIT_MAX:
            return True
        hits.append(now)
        return False


def reset_rate_limit_for_tests():
    with _rate_lock:
        _rate_hits.clear()


def _honeypot_filled(data):
    for field in HONEYPOT_FIELDS:
        value = data.get(field)
        if value is None:
            continue
        if str(value).strip():
            return True
    return False


def _submitted_too_fast(data, now_ms):
    started = data.get('form_started_at')
    if started in (None, ''):
        return False
    try:
        started_ms = int(started)
    except (TypeError, ValueError):
        return True
    return (now_ms - started_ms) < MIN_FORM_FILL_MS


def _turnstile_failed(data):
    secret = (current_app.config.get('TURNSTILE_SECRET_KEY') or '').strip()
    if not secret:
        return False
    token = (data.get('turnstile_token') or data.get('cf-turnstile-response') or '').strip()
    if not token:
        return True
    try:
        import requests
        resp = requests.post(
            'https://challenges.cloudflare.com/turnstile/v0/siteverify',
            data={'secret': secret, 'response': token, 'remoteip': _client_ip()},
            timeout=8,
        )
        payload = resp.json() if resp.ok else {}
        return not payload.get('success')
    except Exception:
        return True


def validate_signup_payload(data, now=None):
    """Return (cleaned, error, status). cleaned is None when error is set."""
    data = data or {}
    testing = bool(current_app.config.get('TESTING'))
    now = time.time() if now is None else now
    now_ms = int(now * 1000)

    if _honeypot_filled(data):
        return None, 'Signup failed. Please try again.', 400
    if not testing and _submitted_too_fast(data, now_ms):
        return None, 'Signup failed. Please try again.', 400
    if not testing and _rate_limited(_client_ip(), now):
        return None, 'Too many signup attempts. Please try again later.', 429
    if _turnstile_failed(data):
        return None, 'Please complete the signup check and try again.', 400

    email = normalize_email(data.get('email'))
    password = (str(data.get('password')) if data.get('password') is not None else '').strip()
    confirm = (str(data.get('confirm_password')) if data.get('confirm_password') is not None else '').strip()

    if not email:
        return None, 'Email is required', 400
    if not EMAIL_RE.match(email):
        return None, 'Enter a valid email address', 400
    if looks_like_bot_email(email):
        return None, 'Enter a valid email address', 400
    if not password:
        return None, 'Password is required', 400
    if len(password) < MIN_PASSWORD_LENGTH:
        return None, 'Password is too short', 400
    if len(password) > MAX_PASSWORD_LENGTH:
        return None, 'Password is too long', 400
    if password != confirm:
        return None, 'Password and confirmation do not match', 400
    if email_is_registered(email):
        return None, 'An account with this email already exists', 400

    return {'email': email, 'password': password}, None, None
