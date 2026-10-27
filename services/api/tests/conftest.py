import pytest
from httpx import ASGITransport, AsyncClient
from services.api.app.core.config import settings
from services.api.app.db.session import engine
from services.api.app.main import app

settings.ENVIRONMENT = "test"


@pytest.fixture(scope="session", autouse=True)
async def cleanup_db():
    yield
    await engine.dispose()


@pytest.fixture
async def client():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
