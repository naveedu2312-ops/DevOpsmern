# Test and security report

Source: GitHub Actions run **50518698399** (commit `cd7ead1`), 19 Dec 2026.
Full machine-readable reports are attached to each run as artifacts
(`backend-test-report`, `playwright-report-e2e`, `playwright-report-production`,
`security-report-*`) and Trivy SARIF is uploaded to GitHub code scanning.

## 1. Automated tests

### Backend unit / API tests (Vitest + Supertest, DB mocked) - 11/11 passed

| Area | Tests |
|---|---|
| System | `/health` returns ok; `/metrics` exposes `http_requests_total` |
| Tasks API | list, create (201), get 404, delete 404 |
| Projects API | list |
| Regression (bugs found by E2E) | UI payload with `description: null` + `YYYY-MM-DD` accepted; invalid body -> 400 (no crash); DB error -> 500 (no crash); dashboard response matches the frontend contract |

### Playwright end-to-end - 6/6 passed, twice per pipeline

| Test | Pre-deploy (compose, GHCR images) | Production (EC2 :30080) |
|---|---|---|
| API health endpoint responds ok | ✅ | ✅ |
| Prometheus metrics are exposed | ✅ | ✅ |
| Task API returns seeded data from PostgreSQL | ✅ | ✅ |
| Application loads and displays dashboard | ✅ | ✅ |
| Create, list and delete a task (UI) | ✅ | ✅ |
| Navigate to Projects and Calendar pages | ✅ | ✅ |

Post-deploy checks in the same job: Grafana `/api/health` -> `database: ok`;
Prometheus has at least one healthy `nexus-taskflow-backend` target (2 found).

**Gate:** pre-deploy E2E failure blocks Terraform and deployment (proven in run
50506928480). Production smoke failure triggers automatic rollback.

## 2. Security scanning (Trivy)

### Policy

| Scan | Scope | Blocks the pipeline when |
|---|---|---|
| Repository | npm lockfiles (backend, frontend), secrets in all files | any **CRITICAL** vulnerability with a fix available, or any secret |
| Images | OS packages + Node packages of both images | any **CRITICAL** vulnerability with a fix available |
| IaC config | Dockerfiles, Kubernetes manifests, Terraform | report only (findings below are triaged) |

### Results

| Target | CRITICAL | HIGH | MEDIUM | Gate |
|---|---|---|---|---|
| `backend/package-lock.json` | 0 | 0 | 0 | ✅ pass |
| `frontend/package-lock.json` | 0 | 0 | 0 | ✅ pass |
| Secrets (whole repo) | 0 | - | - | ✅ pass |
| Backend image (alpine 3.25 + node_modules) | 0 | 0 | 0 | ✅ pass |
| Frontend image (nginx stable-alpine, alpine 3.24) | 0 | 0 | 0 | ✅ pass |

Image hardening that produced these results: Node 20 (EOL) -> Node 22, `apk upgrade`
in runtime stages, npm/corepack/yarn removed from the backend runtime image,
backend runs as the non-root `node` user.

### IaC misconfiguration findings (report-only) and triage

| Finding | Files | Status |
|---|---|---|
| AWS-0104 (CRITICAL) unrestricted SG egress | `terraform/main.tf` | Accepted: nodes must pull images and packages from the internet |
| AWS-0107 (HIGH) SSH open to 0.0.0.0/0 | `terraform/main.tf` | Accepted with mitigation: key-only auth; GitHub-hosted runners have changing IPs. Set `allowed_ssh_cidr` to restrict |
| KSV-0014 readOnlyRootFilesystem | all workloads | Backlog: needs writable `emptyDir` mounts per image |
| KSV-0118 / KSV-0012 default/root security context | frontend, postgres | Backlog: switch to `nginx-unprivileged` (port 8080) and Postgres `runAsUser: 70` |
| KSV-0104 seccomp profile | all workloads | Backlog: add `seccompProfile: RuntimeDefault` |
| KSV-0010 / KSV-0121 / KSV-0023 hostPID, hostPath | node-exporter | Accepted: required for host metrics |
| KSV-0013 image tag | backend, frontend | False positive: Kustomize sets the commit-SHA tag at render time |
| KSV-01010 sensitive key `PORT` | configmap | False positive |
| KSV-0125 untrusted registry | Prometheus, Grafana, node-exporter | Accepted: official upstream images, version-pinned |
| DS-0002 no USER | `frontend/Dockerfile` | Backlog: same as KSV-0118 frontend item |

No CRITICAL or HIGH vulnerability in shipped code or images; the only CRITICAL item is
a documented, accepted network-egress rule.

## SonarQube code analysis

Job "Security - SonarQube code analysis and quality gate" in `.github/workflows/ci-cd.yml`;
settings in `sonar-project.properties`. A SonarQube Community Build server runs as a
container inside the job (no external account or secret), scans `backend/src` and
`frontend/src`, and the scanner waits for the quality gate. The gate fails if the
reliability or security rating of the whole codebase is worse than A. The image build
and everything after it need this job, so a failed gate stops the release.

| Run | Result |
|---|---|
| 52096059161 (first scan) | 2 bugs found: unhandled promise rejections in `Projects.tsx` and `Tasks.tsx` |
| 52097031195 (proof branch `sonar-gate-proof`) | Gate FAILED on the unfixed code; Docker, Terraform and deploy were skipped |
| 52097301844 (after fix, `main`) | Gate PASSED: 0 bugs, 0 vulnerabilities, 0 security hotspots, ratings A; full deploy green |

Remaining: 12 code smells, mostly accessibility (form labels not tied to inputs). They
do not affect the gate and are listed in the `sonarqube-report` artifact of each run.
Because the server is created fresh in every run, results are kept as that artifact and
in the job summary, not in a permanent dashboard.
