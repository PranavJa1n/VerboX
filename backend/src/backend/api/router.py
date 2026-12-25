from fastapi import APIRouter
from .routes import evaluate, traces, metrics, feedback, auth, projects, billing, approvals, password_reset, oauth

api_router = APIRouter()

# Attach the sub-routers
api_router.include_router(billing.router, prefix="/billing", tags=["Billing"])
api_router.include_router(auth.router, prefix="/auth", tags=["Auth"])
api_router.include_router(password_reset.router, prefix="/auth", tags=["Auth"])
api_router.include_router(oauth.router, prefix="/auth/oauth", tags=["Auth"])
api_router.include_router(projects.router, prefix="/projects", tags=["Projects"])
api_router.include_router(evaluate.router, prefix="/evaluate", tags=["Evaluation"])
api_router.include_router(traces.router, prefix="/traces", tags=["Telemetry"])
api_router.include_router(metrics.router, prefix="/metrics", tags=["Dashboard"])
api_router.include_router(feedback.router, prefix="/feedback", tags=["Human Feedback"])
api_router.include_router(approvals.router, prefix="/approvals", tags=["Approvals"])
