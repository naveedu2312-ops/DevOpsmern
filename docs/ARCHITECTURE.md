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

## 2. Runtime (AWS EC2 + K3s, 3 nodes, one service role per node)

```mermaid
flowchart TB
    U([User browser]) -->|:30080| NP
    OPS([Operator]) -->|:30030 / :30090| NP
    GHA([GitHub Actions runner]) -->|SSH :22 Ansible| SRV & APP & MON

    subgraph AWS["AWS us-east-1 - security group nexus-taskflow-k3s (22, 30080, 30030, 30090, all traffic between nodes)"]
      S3[(S3 bucket<br/>Terraform state)]
      subgraph SRV["Server 3.228.52.109 - existing instance<br/>K3s control plane - label nexus/data"]
        NP{{NodePorts<br/>routed to any node}}
        DB[(PostgreSQL 16<br/>PVC 5Gi)]
        NE1[node-exporter]
      end
      subgraph APP["worker-app - t3.small (Terraform)<br/>label nexus/app"]
        FE[frontend x2<br/>nginx + React]
        BE[backend x2<br/>Express + prom-client]
        NE2[node-exporter]
      end
      subgraph MON["worker-monitoring - t3.small (Terraform)<br/>label nexus/monitoring"]
        PROM[Prometheus<br/>PVC 5Gi]
        GRAF[Grafana]
        NE3[node-exporter]
      end
    end
    GHCR[(ghcr.io images)] -.pull.-> FE & BE

    NP --> FE
    NP --> GRAF & PROM
    FE -->|/api| BE -->|5432 over flannel VXLAN| DB
    PROM -->|scrape| BE & NE1 & NE2 & NE3
    GRAF --> PROM
```

Placement is enforced with `nodeSelector` labels that Ansible applies
(`nexus/app`, `nexus/data`, `nexus/monitoring`). A role without its own worker falls
back to the server, so the same manifests also run on a single node
(`WORKER_ROLES='[]'`). The pipeline fails if any service runs on the wrong node.

| Node | Instance | Services | Approx. cost |
|---|---|---|---|
| Server `ip-172-31-25-210` (Elastic IP 3.228.52.109) | existing c7i-flex.large, 4 GB | K3s control plane, PostgreSQL | existing |
| `worker-app` `ip-172-31-31-181` | t3.small, 2 GB | frontend x2, backend x2 | ~20 USD/month |
| `worker-monitoring` `ip-172-31-19-35` | t3.small, 2 GB | Prometheus, Grafana | ~20 USD/month |

## 3. Component responsibilities

| Tool (required category) | Where | What it does in this project |
|---|---|---|
| **Git / GitHub** (VCS) | `naveedu2312-ops/DevOpsmern` | Source of truth; every push triggers the pipeline; PR #1 introduced the pipeline |
| **Docker** (containerization) | `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose*.yml` | Multi-stage, non-root backend, npm-free runtime; compose stack used for pre-deploy E2E |
| **Kubernetes - K3s** (orchestration) | `kubernetes/` (Kustomize) | Deployments, Services, PVCs, ConfigMaps; rolling updates with zero unavailable pods |
| **Terraform** (IaC) | `terraform/` | S3 remote state; looks up the existing EC2 read-only; manages the cluster security group + attachment; creates one worker instance per service role |
| **Ansible** (config mgmt) | `ansible/playbook.yml`, `ansible/rollback.yml` | Installs/configures K3s, host network prep, creates K8s secrets from GitHub secrets, deploys, waits for rollouts, rollback |
| **GitHub Actions** (CI/CD) | `.github/workflows/ci-cd.yml` | 11-job gated pipeline; `ops-diagnostics.yml` for read-only cluster troubleshooting |
| **Playwright** (testing) | `tests/` | 6 E2E tests run twice: pre-deploy on the published images, post-deploy on production |
| **Prometheus + Grafana** (monitoring) | `kubernetes/monitoring/`, `monitoring/` | Scrapes backend pods, node-exporter, cAdvisor; Grafana dashboard provisioned as code |
| **SonarQube** (code quality) | pipeline | A SonarQube Community server starts inside the job, scans `backend/src` and `frontend/src`, and a quality gate (reliability and security rated A) blocks the image build and deploy. Settings: `sonar-project.properties` |
| **Trivy** (security) | pipeline | Repo deps + secrets + IaC misconfig scan, and image scans for both services; CRITICAL findings block |

## 4. Key design decisions

- **The existing EC2 is never replaced.** Terraform finds it by its Name tag (`DevOpsFinal`)
  via a `data` source and only attaches a security group and an Elastic IP, so the address
  survives stop/start. A pipeline safety step aborts if a plan would ever
  delete or replace a non-worker instance.
- **The image that is tested is the image that is deployed.** Images are pushed to GHCR by
  commit SHA after the Trivy gate; Playwright then pulls those exact images; K3s deploys
  the same SHA.
- **Secrets never live in Git.** Kubernetes secrets are created at deploy time by Ansible
  from GitHub encrypted secrets (`no_log` everywhere). The committed placeholder
  `secret.yaml` was removed.
- **K3s advertises the private IP.** An EC2 instance cannot reach its own public IP on
  6443; advertising the public IP broke every in-cluster API client (see EVIDENCE.md).
- **One worker per service role, t3.small.** `WORKER_ROLES` (repository variable, default
  `["app","monitoring"]`) controls which roles get their own instance. Moving monitoring
  volumes to their node is automatic; the database volume is never moved automatically.
