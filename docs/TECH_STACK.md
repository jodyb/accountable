This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend uses SQLAlchemy Core with no raw SQL, and fills the database with the sample data when it is new. The data is in a local SQLite file on a developer's computer and in the tests, and in Postgres on Supabase when `DATABASE_URL` is set, through psycopg.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts, the drag-and-drop pipeline and the user menu (Radix Dropdown Menu). Don't hand-roll what a mature library does well.

Supabase provides sign-in (Supabase Auth, called through its REST API with `fetch`, with no Supabase client library) and the shared database. The backend checks each request's token against Supabase's published signing keys with PyJWT. The app is deployed to Render as one free web service (`render.yaml`) that serves the built frontend and the API from one origin.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails
- `npm run check` runs the secret scan, formatting, linting and type checks, then `npm test`
- `npm run seed` resets the local database to the sample data
- `npm run build` then `npm start` runs the built app the way Render does

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data. They never contact Supabase: in test mode the backend stands in for Supabase Auth.
