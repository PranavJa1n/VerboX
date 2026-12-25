<h1 align="center">
  <img src="docs/images/banner.png" alt="VerboX: policy checks, human approvals and audits for AI agent tools" width="100%">
</h1>

<p align="center">
  <a href="https://verbox.akshatcodes.me"><img src="https://img.shields.io/badge/live-verbox.akshatcodes.me-ff802c?style=flat-square" alt="Live site"></a>
  <a href="https://pypi.org/project/verbox/"><img src="https://img.shields.io/pypi/v/verbox?style=flat-square&label=PyPI&color=ff802c" alt="PyPI version"></a>
  <a href="https://github.com/PranavJa1n/VerboX/actions/workflows/deploy-backend.yml"><img src="https://img.shields.io/github/actions/workflow/status/PranavJa1n/VerboX/deploy-backend.yml?branch=main&style=flat-square&label=API%20deploy" alt="API deploy status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-555?style=flat-square" alt="MIT license"></a>
</p>

<p align="center">
  <b>VerboX checks instrumented Python tools against project policies, asks people to approve sensitive calls, and audits completed actions.</b><br>
  It works with individual tools and multi-agent workflows.
</p>

<p align="center">
  <a href="https://verbox.akshatcodes.me"><b>Live app</b></a> ·
  <a href="https://verbox.akshatcodes.me/docs"><b>Docs</b></a> ·
  <a href="sdk/README.md"><b>SDK guide</b></a> ·
  <a href="backend/README.md"><b>Backend and billing</b></a> ·
  <a href="backend/BACKEND_DEPLOYMENT.md"><b>Release checklist</b></a>
</p>

## See it in code

```sh
python -m pip install --upgrade "verbox>=0.4.0"
```

```python
from verbox import guard, trace

@guard(agent_id="ops", wait_seconds=60)  # Checks the policy before the tool runs.
@trace(agent_id="ops")                   # Sends the result for storage and audit.
def scale_cluster(replicas: int):
    return {"requested_replicas": replicas}  # Replace with your own validated call.
```

With the example policy in the [SDK guide](sdk/README.md), more than 10 replicas needs a person's approval and more than 20 is always blocked.

## How a call moves through VerboX

```mermaid
flowchart TD
    call([Agent calls a tool]) -->|"@guard"| policy[Project policy]
    policy -->|block| stop([Tool stays stopped])
    policy -->|review| queue[Review queue]
    policy -->|allow| run[Tool runs]
    queue -->|rejected| stop
    queue -->|approved: one identical retry| run
    run -->|"@trace"| audit[Azure OpenAI audit]
    audit --> label[People label flagged audits]
    label -.->|up to 3 recent corrections| audit

    classDef good fill:#1f7a4d,stroke:#1f7a4d,color:#ffffff
    classDef wait fill:#b84e0c,stroke:#b84e0c,color:#ffffff
    classDef bad fill:#b3312a,stroke:#b3312a,color:#ffffff
    class run good
    class queue wait
    class stop bad
```

### 1. Guard the call

`@guard` binds the tool’s arguments and submits them to `POST /api/v1/evaluate/`.

- Unconfigured tools, invalid credentials, invalid responses and missing required arguments stop execution.
- Block rules take precedence.
- A review rule returns an approval ID and keeps the tool stopped.

### 2. Ask a person

An authenticated account owner can approve or reject a request in **Review queue**.

- Approval permits one identical retry within 30 minutes of the original request.
- The SDK can wait or let an orchestrator resume later.
- Approval cannot undo a previous tool call.

### 3. Reuse safe reads

Only opt-in read tools use Redis. The cache key uses the account, project, tool and normalized JSON arguments. It matches equal inputs and expires results after 60 seconds.

> [!WARNING]
> Never enable caching on writes or user-specific reads that lack an identity in their inputs.

### 4. Audit the result

`@trace` submits the result for storage and a background Azure OpenAI audit.

- Completing a trace can trigger a separate comparison of related claims.
- Reviewers can label flagged audits.
- Future audits receive up to three recent corrections for the same account, project and tool.

### 5. Track credits

Billing tracks credit use and requests. Admins contact users directly and approve the actual amount to grant. VerboX collects no card data.

> [!IMPORTANT]
> **Scope:** Only wrapped tools pass through these controls. Keep infrastructure permissions narrow, validate inputs inside the tool, and keep policy credentials away from the agent. A compromised process with direct infrastructure access can bypass a Python decorator.

## Project map

| Folder | What it is |
| --- | --- |
| [`sdk/`](sdk/README.md) | The `verbox` Python package: `@guard`, `@trace` and the `verbox` command |
| [`backend/`](backend/README.md) | The FastAPI control plane: policies, approvals, audits and billing |
| [`frontend/`](frontend/) | The Next.js website and dashboard |
| [`pixos/`](pixos/) | The LangGraph demonstration |

## Local development

Use Python 3.14 for the API, Node 22+ for the dashboard and a local MongoDB instance. Configure Redis for opt-in read caching.

> [!CAUTION]
> Use a separate development database. The root environment file can point to a live service.

**1. Install the API and its language model**

```sh
uv sync --directory backend --frozen
uv pip install --python backend/.venv/bin/python https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl
```

**2. Add your settings**

Set the variables in [backend/.env.example](backend/.env.example) in the root `.env` or the process environment. Generate two independent secrets with `openssl rand -hex 32`. Set the Azure resource endpoint and credentials to use model audits.

**3. Start the API**

```sh
backend/.venv/bin/uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

**4. Start the dashboard**

In a second terminal, set `BACKEND_URL=http://127.0.0.1:8000/api/v1` in `frontend/.env.local` and run:

```sh
cd frontend && npm ci && npm run dev
```

**5. Create your first rule**

Open [localhost:3000](http://localhost:3000). Create an account. Select **API keys** to generate separate runtime and policy credentials. Follow the [SDK guide](sdk/README.md) to set up your first rule.

## Verification

With the API dependencies and model installed, run these from the repository root.

```sh
(cd backend && .venv/bin/python -m pytest -q)
PYTHONPATH=sdk/src backend/.venv/bin/python -m pytest -q sdk/tests
(cd frontend && npm run typecheck && npm run build && npm audit)
```

The tests create a random database on loopback and remove that database on completion. Set `VERBOX_TEST_MONGO_PORT` if MongoDB is on a different local port. Redis and Azure calls are simulated.

## Pixos demonstration

[Pixos](pixos/) is the separate LangGraph demonstration against mocked infrastructure. Its policies include a protected rollback, a hard scaling limit and explicit read permissions. Use the local SDK in this checkout.

To prepare the root environment used by the script, run `uv venv --python 3.14 .venv` if needed and:

```sh
uv pip install --python .venv/bin/python -e ./sdk -e ./pixos
```

> [!CAUTION]
> The showcase script resets its demo database and Docker resources, runs continuously and can consume real audit credits.

## Authors

Built by

<table>
  <tr>
    <td align="center"><a href="https://github.com/akshat-gupta-111"><img src="https://github.com/akshat-gupta-111.png?size=160" width="80" alt=""><br><b>Akshat Gupta</b></a></td>
    <td align="center"><a href="https://github.com/Madhav2005-Garg"><img src="https://github.com/Madhav2005-Garg.png?size=160" width="80" alt=""><br><b>Madhav Garg</b></a></td>
    <td align="center"><a href="https://github.com/PranavJa1n"><img src="https://github.com/PranavJa1n.png?size=160" width="80" alt=""><br><b>Pranav Jain</b></a></td>
  </tr>
</table>

Released under the [MIT license](LICENSE).
