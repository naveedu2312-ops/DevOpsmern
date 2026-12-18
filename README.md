# Nexus TaskFlow

A three-tier SaaS Task Management Platform built with **React + TypeScript + Vite**, **Node.js + Express + TypeScript**, and **PostgreSQL**, packaged with **Docker**, **Kubernetes (K3s)**, **GitHub Actions CI/CD + Trivy**, **Terraform**, **Ansible**, **Playwright**, **Prometheus**, and **Grafana**.

## Architecture

```mermaid
flowchart LR
    U[User Browser] --> FE[Frontend: React + Nginx :3000]
    FE -->|/api/*| BE[Backend: Express API :4000]
    BE -->|pg| DB[(PostgreSQL 16 :5432)]
    PROM[Prometheus :9090] -->|/metrics| BE
    GRAF[Grafana :3001] --> PROM
```

## Project Structure

```text
nexus-taskflow/
├── frontend/          # React + TypeScript + Vite + Recharts UI
├── backend/           # Express + TypeScript + Zod + prom-client API
├── database/          # PostgreSQL schema & seed script (init.sql)
├── kubernetes/        # K3s/Kubernetes Deployments, Services, PVC, ConfigMap, Secret
├── terraform/         # AWS EC2 + Security Group IaC
├── ansible/           # Ubuntu server provisioning (Docker + K3s)
├── monitoring/        # Prometheus & Grafana provisioning + dashboards
├── tests/             # Playwright end-to-end tests
├── .github/workflows/ # GitHub Actions CI/CD + Trivy security scanning
├── docker-compose.yml # Full-stack local container orchestration
└── .env.example       # Environment variable template
```

## Quick Start with Docker (Recommended)

1. Copy the environment template:
   ```bash
   cp .env.example .env
   ```
2. Start all services (PostgreSQL, Backend, Frontend, Prometheus, Grafana):
   ```bash
   docker compose up --build
   ```
3. Access the services:
   - **Frontend**: http://localhost:3000
   - **Backend Health**: http://localhost:4000/health
   - **Prometheus**: http://localhost:9090
   - **Grafana**: http://localhost:3001 (default `admin` / `admin`)

## Running Locally (Without Docker)

- **Backend**:
  ```bash
  cd backend
  npm install
  npm run build
  npm test
  npm run dev
  ```
- **Frontend**:
  ```bash
  cd frontend
  npm install
  npm run build
  npm run dev
  ```

## Automated Testing

- **Backend Unit/API Tests (Vitest + Supertest)**:
  ```bash
  cd backend && npm test
  ```
- **End-to-End Tests (Playwright)** (requires the app running, e.g. via `docker compose up`):
  ```bash
  cd tests
  npm install
  npx playwright install chromium
  npm run test:e2e
  ```

## Kubernetes (K3s) Deployment

Update `kubernetes/secret.yaml` with strong passwords, then apply:
```bash
kubectl apply -f kubernetes/namespace.yaml
kubectl apply -f kubernetes/
```

## Terraform & Ansible (AWS Cloud Deployment)

> **Note:** Running `terraform apply` requires valid AWS credentials (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`) and may incur AWS EC2 charges.

```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars
terraform init
terraform plan
# terraform apply
```

Once the EC2 instance is provisioned, configure it with Ansible:
```bash
cd ansible
cp inventory.ini.example inventory.ini
# Update inventory.ini with your EC2 public IP
ansible-playbook -i inventory.ini playbook.yml
```

## CI/CD & Security (GitHub Actions + Trivy)

The workflow in `.github/workflows/ci.yml` runs on every push and pull request to `main`/`master`:
1. Builds and tests the backend (`npm run build && npm test`).
2. Builds the frontend (`npm run build`).
3. Builds Docker images for both services and scans them with **Trivy** for `CRITICAL` and `HIGH` vulnerabilities.
