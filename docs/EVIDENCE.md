# Pipeline execution evidence and change log

All results below come from real GitHub Actions runs and live checks against
`98.94.87.70`, recorded on 19 Dec 2026. Run links:
`https://github.com/naveedu2312-ops/DevOpsmern/actions/runs/<run id>`.

## 1. Final state: fully green, end to end

**Run 50518698399** (commit `cd7ead1`, `main`) - push to verified production in ~6 minutes.

| # | Job | Result | Evidence |
|---|---|---|---|
| 1 | Backend - build & unit/API tests | ✅ | `Tests 11 passed (11)` |
| 2 | Frontend - type-check & build | ✅ | `tsc -b && vite build` |
| 3 | IaC - Terraform, Ansible & K8s validation | ✅ | fmt, validate, syntax-check, kubeconform `-strict` |
| 4 | Security - Trivy repo scan | ✅ | gate: 0 fixable CRITICAL vulns, 0 secrets |
| 5 | Docker - build, Trivy gate, publish (backend) | ✅ | 0 CRITICAL/HIGH/MEDIUM vulns; pushed `ghcr.io/naveedu2312-ops/devopsmern-backend:<sha>` |
| 6 | Docker - build, Trivy gate, publish (frontend) | ✅ | 0 CRITICAL/HIGH/MEDIUM vulns; pushed `...-frontend:<sha>` |
| 7 | Playwright E2E - published images on docker compose | ✅ | `6 passed` |
| 8 | Terraform - provision AWS infrastructure | ✅ | `No changes. Your infrastructure matches the configuration.` |
| 9 | Ansible - configure K3s & deploy | ✅ | all rollouts complete, in-cluster `/health` = ok |
| 10 | Playwright smoke + monitoring checks on EC2 | ✅ | `6 passed` against `http://98.94.87.70:30080`; Grafana `database: ok`; Prometheus backend targets up |
| 11 | Rollback on failed deployment | ⏭ skipped | correct - nothing failed |

Previous consecutive green run: **50518024631** (commit `2826c4e`).

### Cluster state after deployment (from the Ansible job)

```
node/ip-172-31-25-210   Ready   control-plane   v1.37.4+k3s1
monitoring       grafana          1/1 Running
monitoring       node-exporter    1/1 Running
monitoring       prometheus       1/1 Running
nexus-taskflow   backend   x2     1/1 Running
nexus-taskflow   frontend  x2     1/1 Running
nexus-taskflow   postgres         1/1 Running
kube-system      coredns, local-path-provisioner, metrics-server  1/1 Running
```

### Prometheus targets (from the smoke job)

```
kubernetes-cadvisor     https://172.31.25.210:10250/metrics/cadvisor  up
nexus-taskflow-backend  http://10.42.0.42:4000/metrics                up
nexus-taskflow-backend  http://10.42.0.45:4000/metrics                up
node-exporter           http://10.42.0.9:9100/metrics                 up
prometheus              http://localhost:9090/metrics                 up
```

### Independent live verification (browser on the operator's machine)

- `http://98.94.87.70:30080` - dashboard renders "Welcome back, Alex" with task counts
  read from PostgreSQL (Total 2, In Progress 1, Pending 1).
- `http://98.94.87.70:30030` - Grafana login page served (anonymous access disabled).
- Prometheus queries returned: all 5 `up` series = 1; node CPU ~5.6 %; node memory ~43 %;
  backend counters include `POST / 201` and `DELETE /:id 204` produced by the
  production Playwright run.

## 2. Failure handling proven by real runs

| Run | What happened | Gate behaviour |
|---|---|---|
| 50506928480 | Playwright found 3 real app bugs (below) | E2E failed -> Terraform, deploy, smoke **skipped**. Nothing reached EC2. |
| 50509161534 / 50509770956 | Invalid AWS secret | Terraform stopped before any change; deploy skipped |
| 50511380859 ... 50516199449 | Deployment did not become healthy | Ansible failed -> **rollback job ran automatically**; pipeline marked failed |

## 3. Problems found and fixed (chronological)

| # | Problem | Root cause | Fix (commit) |
|---|---|---|---|
| 1 | Original pipeline failed at "Set up job" (run 50331502775) | `aquasecurity/trivy-action@0.28.0` - the real tag is `v0.28.0` | All actions pinned by commit SHA (`56e0fa4`) |
| 2 | Trivy could never fail the build | `exit-code: '0'` on every scan | Separate report steps and blocking CRITICAL gates (`56e0fa4`) |
| 3 | Images never published | login `if:` checked an env var that was never set; no push step | Push to GHCR by SHA after the gate (`56e0fa4`) |
| 4 | K8s pods could not have started | local image names, no `init.sql`, committed placeholder secret | Kustomize + GHCR images, init ConfigMap, secrets from GitHub (`56e0fa4`) |
| 5 | E2E test deleted a seeded task | new tasks sort last; test clicked the first delete button | Delete scoped to the created row (`56e0fa4`) |
| 6 | Frontend container "unhealthy" in compose | healthcheck used `localhost` -> `::1`, nginx IPv4-only | Healthchecks use `127.0.0.1` (`53565b3`) |
| 7 | **Dashboard page crashed** | API returned `{counts,priority,upcoming,activity}`, UI reads `{summary,priorityDistribution,recentTasks,upcomingDeadlines,recentActivity}` | API returns the UI contract + regression test (`f6e5af2`) |
| 8 | **Creating a task from the UI always failed** | schema rejected `description: null` and `YYYY-MM-DD` due dates the UI sends | Schema accepts both + regression test (`f6e5af2`) |
| 9 | **Any invalid request crashed the API process** | Express 4 does not catch async rejections | `safeRouter` forwards errors to the error middleware (400/500) + tests (`f6e5af2`) |
| 10 | AWS signature mismatch | secret key value held the access key ID | Whitespace-safe credential step that prints only lengths (`e96ecb5`); secret corrected by owner |
| 11 | `s3:CreateBucket` AccessDenied | IAM user lacked S3 permission | Owner attached AmazonS3FullAccess |
| 12 | Manifest copy failed | target directory missing | `file: state=directory` (`43aa113`) |
| 13 | Rollback failed on first deploy | no previous revision exists | Rollback skips deployments with < 2 revisions (`43aa113`) |
| 14 | **All in-cluster API clients timed out** (CoreDNS, storage provisioner) | K3s installed with `--node-external-ip`, so the API was advertised on the public IP, which the instance cannot reach on 6443 | Advertise the private IP; Ansible detects and reconfigures (`cbf6fad`). Found with the read-only diagnostics workflow (run 50516105385) |
| 15 | Rollout check failed although pods recovered | deployments had exceeded their progress deadline while storage was broken | Wait on `Available`, then `rollout status` for the new revision (`2826c4e`, `cd7ead1`) |

## 4. Changes made to the server

Applied only by the pipeline (Ansible / Terraform), never by hand:

- K3s v1.37 server installed, then reconfigured to `--advertise-address/--node-ip 172.31.25.210 --disable traefik`.
- iptables `FORWARD ACCEPT` rules for `10.42.0.0/16` and `10.43.0.0/16` (Docker sets the FORWARD policy to DROP).
- `/opt/nexus-taskflow/rendered.yaml` (deployed manifests).
- AWS: security group `nexus-taskflow-k3s` + attachment to the instance's network interface;
  S3 bucket `nexus-taskflow-tfstate-<account>` (versioned, public access blocked).

Not touched: the pre-existing docker-compose stack (`nexus-*` containers) that was already
running on the instance, and the instance's existing security groups.

## 5. Useful commands

```bash
# Watch the pipeline
gh run list -R naveedu2312-ops/DevOpsmern
gh run watch -R naveedu2312-ops/DevOpsmern

# Read-only cluster diagnostics (no server changes)
gh workflow run "Ops - cluster diagnostics (read-only)" -R naveedu2312-ops/DevOpsmern

# Add 2 worker nodes (costs money - see ARCHITECTURE.md)
gh variable set WORKER_COUNT --body 2 -R naveedu2312-ops/DevOpsmern
```
