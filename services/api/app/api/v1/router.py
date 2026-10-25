from fastapi import APIRouter
from services.api.app.api.v1.endpoints import feedback, health, menu, orders, payments, public, restaurant

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(public.router)
api_router.include_router(restaurant.router)
api_router.include_router(menu.router)
api_router.include_router(orders.router)
api_router.include_router(payments.router)
api_router.include_router(feedback.router)

