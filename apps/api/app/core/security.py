import base64
import hashlib
import re
from datetime import datetime, timedelta, timezone
from typing import Any

import jwt
from cryptography.fernet import Fernet
from passlib.context import CryptContext

from app.core.config import get_settings

pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")

SECRET_PATTERNS = [
    re.compile(r"(sk-[A-Za-z0-9\-_]{20,})"),
    re.compile(r"(ghp_[A-Za-z0-9]{20,})"),
    re.compile(r"(github_pat_[A-Za-z0-9_]{20,})"),
    re.compile(r"(squ_[A-Za-z0-9]{20,})"),
    re.compile(r"(Bearer\s+[A-Za-z0-9\-_\.]{16,})", re.IGNORECASE),
    re.compile(r"(password\s*[=:]\s*['\"]?[^\s'\"]{6,})", re.IGNORECASE),
    re.compile(r"(api_key\s*[=:]\s*['\"]?[^\s'\"]{8,})", re.IGNORECASE),
]


def _get_fernet() -> Fernet:
    settings = get_settings()
    if settings.owl_encryption_key:
        key = settings.owl_encryption_key.encode("utf-8")
    else:
        digest = hashlib.sha256(settings.owl_secret_key.encode("utf-8")).digest()
        key = base64.urlsafe_b64encode(digest)
    return Fernet(key)


def encrypt_secret(plaintext: str) -> str:
    if not plaintext:
        return ""
    return _get_fernet().encrypt(plaintext.encode("utf-8")).decode("utf-8")


def decrypt_secret(ciphertext: str) -> str:
    if not ciphertext:
        return ""
    return _get_fernet().decrypt(ciphertext.encode("utf-8")).decode("utf-8")


def redact_secrets(text: str, extra_secrets: list[str] | None = None) -> str:
    if not text:
        return text
    sanitized = text
    for pattern in SECRET_PATTERNS:
        sanitized = pattern.sub("[REDACTED]", sanitized)
    if extra_secrets:
        for secret in extra_secrets:
            if secret and len(secret) >= 6:
                sanitized = sanitized.replace(secret, "[REDACTED]")
    return sanitized


def redact_payload(data: Any, extra_secrets: list[str] | None = None) -> Any:
    if isinstance(data, str):
        return redact_secrets(data, extra_secrets)
    if isinstance(data, list):
        return [redact_payload(item, extra_secrets) for item in data]
    if isinstance(data, dict):
        return {k: redact_payload(v, extra_secrets) for k, v in data.items()}
    return data


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(subject: str, expires_minutes: int = 60 * 24) -> str:
    settings = get_settings()
    expire = datetime.now(timezone.utc) + timedelta(minutes=expires_minutes)
    payload = {"sub": subject, "exp": expire}
    return jwt.encode(payload, settings.owl_secret_key, algorithm="HS256")


def decode_access_token(token: str) -> str | None:
    settings = get_settings()
    try:
        payload = jwt.decode(token, settings.owl_secret_key, algorithms=["HS256"])
        return payload.get("sub")
    except jwt.PyJWTError:
        return None

