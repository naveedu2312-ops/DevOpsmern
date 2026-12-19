# Architecture

## 1. Delivery pipeline (GitHub Actions)

Every push runs the CI half. Pushes to `main` continue into infrastructure,
deployment and production verification. Each stage gates the next: a failure
stops everything after it.

```mermaid
flowchart LR
    DEV([git push]) --> GH[(GitHub<br/>DevOpsmern)]
    GH --> T1[Backend build +<br/>Vitest/Supertest]
    GH --> T2[Frontend<br/>type-check + build]
    GH --> T3[IaC validation<br/>terraform fmt/validate<br/>ansible syntax<br/>kustomize + kubeconform]
    GH --> S1[Trivy repo scan<br/>deps + secrets + IaC<br/>GATE: CRITICAL]
    T1 & T2 & T3 & S1 --> B[Docker build x2<br/>backend / frontend]
    B --> S2[Trivy image scan<br/>GATE: CRITICAL]
    S2 --> REG[(GHCR<br/>image:commit-sha)]
    REG --> E2E[Playwright E2E<br/>on published images<br/>docker compose]
    E2E -->|main only| TF[Terraform<br/>S3 remote state]
    TF --> AN[Ansible<br/>K3s install/config<br/>secrets + deploy]
    AN --> SM[Playwright smoke<br/>+ Grafana / Prometheus checks<br/>on EC2]
    SM -->|fail| RB[Ansible rollback<br/>rollout undo]
    AN -->|fail| RB
    classDef gate fill:#fde68a,stroke:#b45309,color:#111;
    class S1,S2,E2E,SM gate;
```

## 2. Runtime (AWS EC2 + K3s)

```mermaid
flowchart TB
    U([User browser]) -->|:30080| FE
    OPS([Operator]) -->|:30030| GRAF
    OPS -->|:30090| PROM
    GHA([GitHub Actions runner]) -->|SSH :22 Ansible| NODE

    subgraph AWS["AWS us-east-1"]
      S3[(S3 bucket<br/>Terraform state<br/>versioned, private)]
      SG{{Security group<br/>nexus-taskflow-k3s<br/>22, 30080, 30030, 30090}}
      subgraph NODE["EC2 98.94.87.70 - Ubuntu 26.04 - K3s v1.37 server"]
        subgraph NS1["namespace: nexus-taskflow"]
          FE[frontend x2<br/>nginx + React SPA<br/>NodePort 30080]
          BE[backend x2<br/>Express + prom-client]
          DB[(postgres 16<br/>PVC 5Gi local-path)]
        end
        subgraph NS2["namespace: monitoring"]
          PROM[Prometheus<br/>k8s service discovery<br/>PVC 5Gi]
          GRAF[Grafana<br/>provisioned dashboard]
          NE[node-exporter<br/>DaemonSet]
        end
      end
      W1[[optional worker x0..2<br/>worker_count]]
    end
    GHCR[(ghcr.io images)] -.pull.-> FE & BE

    FE -->|/api /health /metrics| BE --> DB
    PROM -->|scrape /metrics| BE
    PROM --> NE
    PROM -->|cAdvisor| NODE
    GRAF --> PROM
    SG -.attached to.- NODE
    W1 -.joins K3s.- NODE
```

## 3. Component responsibilities

| Tool (required category) | Where | What it does in this project |
|---|---|---|
| **Git / GitHub** (VCS) | `naveedu2312-ops/DevOpsmern` | Source of truth; every push triggers the pipeline; PR #1 introduced the pipeline |
| **Docker** (containerization) | `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose*.yml` | Multi-stage, non-root backend, npm-free runtime; compose stack used for pre-deploy E2E |
| **Kubernetes - K3s** (orchestration) | `kubernetes/` (Kustomize) | Deployments, Services, PVCs, ConfigMaps; rolling updates with zero unavailable pods |
| **Terraform** (IaC) | `terraform/` | S3 remote state; looks up the existing EC2 read-only; manages the cluster security group + attachment; optional worker nodes |
| **Ansible** (config mgmt) | `ansible/playbook.yml`, `ansible/rollback.yml` | Installs/configures K3s, host network prep, creates K8s secrets from GitHub secrets, deploys, waits for rollouts, rollback |
| **GitHub Actions** (CI/CD) | `.github/workflows/ci-cd.yml` | 11-job gated pipeline; `ops-diagnostics.yml` for read-only cluster troubleshooting |
| **Playwright** (testing) | `tests/` | 6 E2E tests run twice: pre-deploy on the published images, post-deploy on production |
| **Prometheus + Grafana** (monitoring) | `kubernetes/monitoring/`, `monitoring/` | Scrapes backend pods, node-exporter, cAdvisor; Grafana dashboard provisioned as code |
| **Trivy** (security) | pipeline | Repo deps + secrets + IaC misconfig scan, and image scans for both services; CRITICAL findings block |

## 4. Key design decisions

- **The existing EC2 is never replaced.** Terraform reads it via a `data` source and only
  attaches a new security group. A pipeline safety step aborts if a plan would ever
  delete or replace a non-worker instance.
- **The image that is tested is the image that is deployed.** Images are pushed to GHCR by
  commit SHA after the Trivy gate; Playwright then pulls those exact images; K3s deploys
  the same SHA.
- **Secrets never live in Git.** Kubernetes secrets are created at deploy time by Ansible
  from GitHub encrypted secrets (`no_log` everywhere). The committed placeholder
  `secret.yaml` was removed.
- **K3s advertises the private IP.** An EC2 instance cannot reach its own public IP on
  6443; advertising the public IP broke every in-cluster API client (see EVIDENCE.md).
- **Workers default to 0.** The two-worker topology is implemented (`worker_count`
  repository variable) but costs roughly 70 USD/month of credits per m7i-flex.large.
