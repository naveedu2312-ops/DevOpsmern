# Nexus TaskFlow - fully automated DevOps pipeline

A three-tier task management app (**React + Vite**, **Node.js/Express + TypeScript**,
**PostgreSQL**) delivered by a gated **GitHub Actions** pipeline. One `git push` to `main`
tests, scans, builds, publishes, provisions, deploys to **K3s on AWS EC2**, verifies
production and rolls back automatically if verification fails. No manual steps.

[![Nexus TaskFlow CI/CD](https://github.com/naveedu2312-ops/DevOpsmern/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/naveedu2312-ops/DevOpsmern/actions/workflows/ci-cd.yml)

| Live service | URL |
|---|---|
| Application | http://98.94.87.70:30080 |
| Grafana (user `admin`, password = `GRAFANA_ADMIN_PASSWORD` secret) | http://98.94.87.70:30030 |
| Prometheus | http://98.94.87.70:30090 |

## Tools

| Category | Tool |
|---|---|
| VCS | Git + GitHub |
| Containerization | Docker (multi-stage images, GHCR registry) |
| Orchestration | Kubernetes - K3s (3 nodes) |
| Automation / IaC | Terraform (S3 remote state) + Ansible |
| CI/CD | GitHub Actions |
| Testing | Playwright (+ Vitest/Supertest unit/API tests) |
| Monitoring | Prometheus + Grafana (+ node-exporter, cAdvisor) |
| Security | Trivy (dependencies, secrets, IaC, images) |

## Pipeline

```mermaid
flowchart LR
    P([push]) --> T[Unit tests<br/>frontend build<br/>IaC validation]
    P --> S1[Trivy repo<br/>GATE]
    T & S1 --> B[Docker build] --> S2[Trivy image<br/>GATE] --> R[(GHCR)]
    R --> E[Playwright E2E<br/>GATE]
    E -->|main| TF[Terraform] --> A[Ansible<br/>K3s deploy] --> SM[Playwright smoke<br/>+ monitoring checks]
    SM -->|fail| RB[auto rollback]
```

| Stage | Runs on | Fails the pipeline when |
|---|---|---|
| Backend build + Vitest/Supertest | every push | any test fails |
| Frontend type-check + build | every push | TypeScript or build error |
| IaC validation | every push | `terraform fmt/validate`, Ansible syntax, kustomize render or kubeconform fails |
| Trivy repo scan | every push | CRITICAL fixable vulnerability or leaked secret |
| Docker build + Trivy image scan + GHCR push | every push | CRITICAL fixable vulnerability in an image |
| Playwright E2E on the published images | every push | any E2E test fails -> **nothing is deployed** |
| Terraform | `main` | plan/apply error, or a plan that would delete/replace the server |
| Ansible configure + deploy | `main` | K3s, secrets or rollout not healthy |
| Playwright smoke + Grafana/Prometheus checks | `main` | production check fails -> **automatic rollback** |

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (diagrams, design decisions),
[docs/EVIDENCE.md](docs/EVIDENCE.md) (run results, problems fixed, change log),
[docs/TEST-AND-SECURITY-REPORT.md](docs/TEST-AND-SECURITY-REPORT.md).

## Repository layout

```text
.github/workflows/ci-cd.yml           # the pipeline
.github/workflows/ops-diagnostics.yml # read-only cluster diagnostics over SSH
backend/      frontend/      database/init.sql
kubernetes/   # Kustomize: app + monitoring/ (Prometheus, Grafana, node-exporter)
terraform/    # S3 backend, existing-EC2 lookup, security group, optional workers
ansible/      # playbook.yml (K3s + deploy), rollback.yml
monitoring/   # Grafana dashboard JSON + provisioning (shared by compose and K3s)
scripts/render-k8s.sh  # renders the exact manifests CI validates and deploys
tests/        # Playwright E2E
docker-compose.yml / docker-compose.ci.yml
```

## One-time setup (already done for this repository)

Repository secrets (Settings -> Secrets and variables -> Actions):

| Secret | Purpose |
|---|---|
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Terraform (IAM user with EC2 + S3 permissions) |
| `EC2_SSH_PRIVATE_KEY` | Ansible SSH to the EC2 instance |
| `POSTGRES_PASSWORD` | database password, injected as a K8s secret |
| `GRAFANA_ADMIN_PASSWORD` | Grafana admin password, injected as a K8s secret |

Optional repository variables: `AWS_REGION` (default `us-east-1`), `EC2_PUBLIC_IP`
(default `98.94.87.70`), `WORKER_ROLES` (default `["app","monitoring"]`: one t3.small
worker per role, about 20 USD/month each; `[]` runs everything on the server).

## Cluster layout

| Node | Runs |
|---|---|
| Server 98.94.87.70 (existing) | K3s control plane, PostgreSQL |
| `worker-app` (t3.small, Terraform) | frontend x2, backend x2 |
| `worker-monitoring` (t3.small, Terraform) | Prometheus, Grafana |

node-exporter runs on every node. The pipeline verifies each service runs on its node.

## Running locally

```bash
cp .env.example .env
docker compose up --build        # app :3000, API :4000, Prometheus :9090, Grafana :3001
cd backend && npm ci && npm test
cd tests && npm install && npx playwright install chromium && npx playwright test
```
