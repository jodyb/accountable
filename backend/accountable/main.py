"""Builds the FastAPI app. On start it applies pending migrations and seeds a new database."""

from contextlib import asynccontextmanager
from datetime import date

from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import FileResponse, JSONResponse

from accountable import auth, config, crm, db, errors, migrate
from accountable.crm import schemas, seed


def start_database() -> None:
    """Migrate the database, creating it if missing, and seed it only if it was just created."""
    engine = db.make_engine()
    if migrate.upgrade(engine):
        with engine.begin() as conn:
            seed.load(conn, date.today())
    db.set_engine(engine)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    start_database()
    yield
    db.get_engine().dispose()
    db.set_engine(None)


def public_router() -> APIRouter:
    """The only routes anyone may call without signing in."""
    router = APIRouter()

    @router.get("/health", tags=["health"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @router.get("/auth-config", tags=["auth"], response_model=auth.AuthConfig)
    def auth_config():
        if config.test_mode():
            from accountable import fake_auth

            return {"supabase_url": fake_auth.BASE_PATH, "publishable_key": "test-publishable-key"}
        return {"supabase_url": config.supabase_url(), "publishable_key": config.publishable_key()}

    return router


def protected_router() -> APIRouter:
    """Every other route. The dependency here means a new route can't leave the check out."""
    router = APIRouter(dependencies=[Depends(auth.current_user)])
    router.include_router(auth.router)
    router.include_router(crm.router)
    return router


def test_router() -> APIRouter:
    """Only mounted when ACCOUNTABLE_TEST=1: Playwright resets its own database and signs in here."""
    from accountable import fake_auth

    router = APIRouter(prefix="/test", tags=["test"], include_in_schema=False)

    @router.post("/reseed", status_code=204)
    def reseed(body: schemas.ReseedIn, conn: db.Conn):
        seed.reset(conn)
        seed.load(conn, body.today)

    router.include_router(fake_auth.router())
    return router


ALL_METHODS = ("GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")


def serve_frontend(app: FastAPI) -> None:
    """The built frontend on the same origin as /api (R49), when `npm run build` has made it."""
    dist = config.frontend_dist().resolve()
    index = dist / "index.html"
    if not index.is_file():
        return

    # Every method, so an unknown /api path is a 404 whatever the method, not a 405 from here.
    @app.api_route("/{path:path}", methods=list(ALL_METHODS), include_in_schema=False)
    def frontend(request: Request, path: str):
        if path == "api" or path.startswith("api/") or request.method not in {"GET", "HEAD"}:
            return JSONResponse(status_code=404, content={"detail": "Not Found"})
        file = (dist / path).resolve()
        if path and file.is_file() and file.is_relative_to(dist):
            return FileResponse(file)
        # Any other path is a page of the app, so a refresh on it loads the app.
        return FileResponse(index)


def create_app() -> FastAPI:
    config.check()
    # No CORS here, and none in Vite (vite.config.ts): pages and /api share one origin.
    app = FastAPI(title="Accountable", version="0.1.0", lifespan=lifespan)
    # Only known host names, so a website using DNS rebinding can't reach the API.
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=config.allowed_hosts())
    errors.install(app)

    api = APIRouter(prefix="/api")
    api.include_router(public_router())
    api.include_router(protected_router())
    if config.test_mode():
        api.include_router(test_router())
    app.include_router(api)
    serve_frontend(app)
    return app


app = create_app()
