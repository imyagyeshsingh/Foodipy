from typing import AsyncGenerator
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from services.api.app.core.config import settings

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
    engine_kwargs["pool_timeout"] = 10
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
