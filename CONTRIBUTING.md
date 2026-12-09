# Contributing — Tour Ostad (OT-01)

Team workflow agreed Day 1. Owner: Rahid. Every contributor follows this file;
the PM enforces it in review.

## 1. Branching

- `main` is always deployable. Never commit to it directly.
- Branch from the latest `main` (backend work that builds on the customer
  app may branch from the active feature branch and note it in the PR).
- Branch names use the owner's task-code prefix from the Master Plan:
  - `rh-backend`, `rh-<task>` — Rahid (backend, `RH-*` / `OT-*` tasks)
  - `mo-<task>` — Mostofa (`MO-*` tasks)
  - `sf-<task>` / `sifat/<topic>` — Sifat (frontend, `SF-*` tasks)
  - `ab-<task>` — Abonty (portal/UI, `AB-*` tasks)
- One task, one branch. Rebase onto `main` before opening the PR.

## 2. Commit convention (task codes in every commit)

Every commit message starts with the Master Plan task code it implements:

```text
<type>(<scope> <TASK-CODE>): <short imperative summary>
```

- `<type>`: `feat`, `fix`, `docs`, `test`, `chore`, `refactor`, `style`
- `<scope>`: `backend`, `frontend`, `portal`, `api`, `auth`, `payment`,
  `ops`, `docs`, `qa`, `devops`
- `<TASK-CODE>`: e.g. `RH-01`, `MO-11`, `SF-16`, `AB-12`, `OT-01`

Examples:

```text
docs(devops OT-01): define branching, PR and commit rules
feat(api RH-01): add health route and env-based config
feat(api RH-03): add response envelope, error codes, rate limit, CORS
```

One commit per task where possible; reference follow-ups as
`refactor(api RH-03): ...` with the same code.

## 3. PR rules

- PR title = task code + deliverable, e.g. `[RH-19] Room/seat allocation API`.
- Link the task's Expected Deliverable ("Done When") from the Master Plan
  in the PR body and show how it is met.
- A PR needs: passing `npm run typecheck`, passing smoke test
  (`npm test` inside `Sifat_Tour_Ostad_Frontend_Implementation/`),
  no secrets in diff, and an OpenAPI entry for every new endpoint (RH-04).
- PM (Sakib) merges. `main` deploys to staging automatically once CI
  (OT-05) lands; until then the author confirms staging manually (OT-04).

## 4. Definition of done (applies to every task)

1. Acceptance criteria from the SRS section met.
2. Server-side authorization enforced (UI hiding is not enforcement, §3.2).
3. Errors use the shared envelope + codes (RH-03); never leak stack traces,
   secrets, or other users' data.
4. Audit event recorded for sensitive actions (RH-10).
5. No Bengali/Unicode data loss; amounts in BDT as exact integers.
