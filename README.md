# VerboX

VerboX checks instrumented Python tools against project policies, asks people to approve sensitive calls, and audits completed actions. It works with individual tools and multi-agent workflows. [SDK guide](sdk/README.md) · [Backend and billing](backend/README.md) · [Release checklist](backend/BACKEND_DEPLOYMENT.md)

## How a call moves through VerboX

1. `@guard` binds the tool’s arguments and submits them to `POST /api/v1/evaluate/`. Unconfigured tools, invalid credentials, invalid responses and missing required arguments stop execution. Block rules take precedence. A review rule returns an approval ID and keeps the tool stopped.
2. An authenticated account owner can approve or reject a request in **Review queue**. Approval permits one identical retry within 30 minutes of the original request. The SDK can wait or let an orchestrator resume later. Approval cannot undo a previous tool call.
3. Only opt-in read tools use Redis. The cache key uses the account, project, tool and normalized JSON arguments. It matches equal inputs and expires results after 60 seconds. Never enable caching on writes or user-specific reads that lack an identity in their inputs.
4. `@trace` submits the result for storage and a background Azure OpenAI audit. Completing a trace can trigger a separate comparison of related claims. Reviewers can label flagged audits. Future audits receive up to three recent corrections for the same account, project and tool.
5. Billing tracks credit use and requests. Admins contact users directly and approve the actual amount to grant. VerboX collects no card data.

**Scope** — Only wrapped tools pass through these controls. Keep infrastructure permissions narrow, validate inputs inside the tool, and keep policy credentials away from the agent. A compromised process with direct infrastructure access can bypass a Python decorator.

## Local development

Use Python 3.14 for the API, Node 22+ for the dashboard and a local MongoDB instance. Configure Redis for opt-in read caching. Use a separate development database. The root environment file can point to a live service.

```sh
uv sync --directory backend --frozen
uv pip install --python backend/.venv/bin/python https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl
```

Set the variables in [backend/.env.example](backend/.env.example) in the root `.env` or the process environment. Generate two independent secrets with `openssl rand -hex 32`. Set the Azure resource endpoint and credentials to use model audits.

```sh
backend/.venv/bin/uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

In a second terminal, set `BACKEND_URL=http://127.0.0.1:8000/api/v1` in `frontend/.env.local` and run `cd frontend && npm ci && npm run dev`. Open [localhost:3000](http://localhost:3000). Create an account. Select **API keys** to generate separate runtime and policy credentials. Follow the [SDK guide](sdk/README.md) to set up your first rule.

## Verification

With the API dependencies and model installed, run these from the repository root. The tests create a random database on loopback and remove that database on completion. Set `VERBOX_TEST_MONGO_PORT` if MongoDB is on a different local port. Redis and Azure calls are simulated.

```sh
(cd backend && .venv/bin/python -m pytest -q)
PYTHONPATH=sdk/src backend/.venv/bin/python -m pytest -q sdk/tests
(cd frontend && npm run typecheck && npm run build && npm audit)
```

[Pixos](pixos/) is the separate LangGraph demonstration against mocked infrastructure. Its policies include a protected rollback, a hard scaling limit and explicit read permissions. Use the local SDK in this checkout. To prepare the root environment used by the script, run `uv venv --python 3.14 .venv` if needed and `uv pip install --python .venv/bin/python -e ./sdk -e ./pixos`. The showcase script resets its demo database and Docker resources, runs continuously and can consume real audit credits.

## Authors

Built by [Akshat Gupta](https://github.com/akshat-gupta-111), [Madhav Garg](https://github.com/Madhav2005-Garg), and [Pranav Jain](https://github.com/PranavJa1n). [MIT license](LICENSE)
