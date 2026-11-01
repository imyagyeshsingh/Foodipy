from typing import AsyncGenerator
import socket
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from services.api.app.core.config import settings

# Resilient DNS fallback for Neon serverless pooler
_orig_getaddrinfo = socket.getaddrinfo
_NEON_IPS = ["18.189.49.143", "3.141.122.14", "3.18.239.121"]

def _neon_dns_fallback(host, port, family=0, type=0, proto=0, flags=0):
    try:
        return _orig_getaddrinfo(host, port, family, type, proto, flags)
    except socket.gaierror:
        if host and "neon.tech" in host:
            results = []
            for ip in _NEON_IPS:
                try:
                    res = _orig_getaddrinfo(ip, port, family, type, proto, flags)
                    results.extend(res)
                except Exception:
                    pass
            if results:
                return results
        raise

socket.getaddrinfo = _neon_dns_fallback

import ssl
try:
    import certifi
    cafile = certifi.where()
except ImportError:
    cafile = None

# Build engine connection arguments dynamically
connect_args = {}
if "sqlite" not in settings.DATABASE_URL:
    if cafile:
        connect_args["ssl"] = ssl.create_default_context(cafile=cafile)
    if "pooler" in settings.DATABASE_URL or "neon.tech" in settings.DATABASE_URL:
        connect_args["statement_cache_size"] = 0
    connect_args["timeout"] = 30
    connect_args["command_timeout"] = 30

# Engine configuration with connection pooling
engine_kwargs = {
    "echo": (settings.ENVIRONMENT == "development" and settings.LOG_LEVEL == "DEBUG"),
    "future": True,
}
if connect_args:
    engine_kwargs["connect_args"] = connect_args

if "sqlite" not in settings.DATABASE_URL:
    engine_kwargs["pool_size"] = settings.DB_POOL_SIZE
    engine_kwargs["max_overflow"] = settings.DB_MAX_OVERFLOW
    engine_kwargs["pool_timeout"] = 30
    engine_kwargs["pool_pre_ping"] = True
    engine_kwargs["pool_recycle"] = 180

engine = create_async_engine(
    settings.DATABASE_URL,
    **engine_kwargs
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """Dependency that yields an async database session per request."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()
