from fastapi import APIRouter
from services.api.app.api.v1.endpoints import health, public, restaurant

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(public.router)
api_router.include_router(restaurant.router)
