# Control plane API

FastAPI runs under `/api/v1`. [Local setup and tests](../README.md) · [Release checklist](BACKEND_DEPLOYMENT.md)

| Caller | Credential | Actions |
| --- | --- | --- |
| Dashboard | 12-hour bearer session held in an HttpOnly cookie by Next.js | Manage projects, keys and policy files, view account data, approve calls, label audits and request credits |
| Runtime | `X-API-Key` from **Runtime** | Evaluate guarded calls, send traces, inspect approval status and read project rules |
| Trusted deployment | `X-API-Key` from **Policy editor** | Replace project rules with `PUT /projects/{project}/rules` |
| Portal admin | Dashboard session for a deployment-managed or portal-appointed admin | View account usage, grant or decline credit requests and manage admin access |

## Review behavior

- `GET /approvals` returns live pending requests and recent decisions. `POST /approvals/{id}` accepts approved or rejected plus an optional note. Only the requesting account can decide. `GET /approvals/{id}` returns status to the SDK. A successful retry consumes the approval atomically after checking the account, project, agent, tool, arguments and policy snapshot.
- `GET /feedback/review?state=pending` returns flagged steps and contradictions. Guardrail decisions and clean audits stay out of the queue. `POST /feedback/label` derives the reviewer from the session. Each verdict has one final review. Disagreement and partial agreement require a note. The reviewed view and agreement metrics use the latest historical label per owned verdict.
- Corrections are sent as untrusted examples to future audits of that tool. They cannot grant policy permissions. Cross-agent contradictions have no single tool to learn from. Their labels contribute to agreement metrics.
- The trace map infers sequence from timestamps. Sequence alone cannot prove delegation. Old records with no owner stay excluded.

## Billing and operations

To give an existing member full portal access, open **Admin → All users**, find the account and choose **Make admin**. Verify the username with the intended person through a trusted channel. Password accounts created before email codes were added have unverified emails. Enter your own password to confirm. Use **Admins only** and **Remove admin** to revoke access. Changes apply on the next authenticated request, including in existing sessions. Removing admin access leaves the member's account, credits and projects intact. Review other grants separately as removal does not revoke roles that admin previously assigned.

All admins can manage other portal-appointed admins. Deployment-managed admins are protected and nobody can change their own role in the portal. The API checks the session on each request. `POST /auth/admin-role` also checks the acting admin's password and the target account ID and role version from the directory. Role history on the target account records the actor, timestamp, new role and version in the same write.

New accounts receive 50 credits. A conditional initialization gives existing accounts without a balance the same trial on first authenticated use. Policy checks and approvals remain free. Each stored span reserves one audit credit and each selected claim pair uses one. The comparison endpoint checks the first 16 claims from up to 100 spans, limits each claim to 2,000 characters and checks at most eight eligible pairs. The response indicates when claim or pair limits apply.

The server rejects an audit with HTTP 402 if the full cost is unavailable. Background model errors refund the reservation. Repeated span IDs in the same account, project and trace, and duplicate completion batches, are deduplicated. A stored span remains available after an audit failure. Resending that ID does not retry the judge. Billing reconciles holds older than one hour against recorded outcomes. In-process background jobs can be interrupted by restarts. Use a durable worker queue before committing to guaranteed delivery.

Users request a paid or student grant in **Billing**. The server takes the account and email from the session. One pending request is allowed per account. The admin opens **Admin**, uses the email link to contact the user, and verifies payment or student eligibility independently. The address may be unverified on accounts created before email codes were added. Never ask for card details or identity documents in a request. Enter the amount actually approved, add an optional public response and grant or decline. Each decision records the operator and timestamp alongside an atomic balance update. The user sees the last 50 decisions and 50 usage entries. The balance is shared across projects.

The service stores tool arguments and results and can transmit them and correction notes to Azure OpenAI. Do not send secrets, personal data or sensitive reasoning. Use a retention policy and review regional requirements before onboarding customers.
