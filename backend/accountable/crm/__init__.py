"""CRM: the first business area. Its routers, mounted by main.py under /api."""

from fastapi import APIRouter

from accountable.crm import (
    activities,
    contacts,
    dashboard,
    deals,
    organizations,
    pipeline,
    search,
)

router = APIRouter()
for module in (organizations, contacts, deals, activities, pipeline, dashboard, search):
    router.include_router(module.router)
