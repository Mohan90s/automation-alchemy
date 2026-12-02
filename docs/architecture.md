# Automation Alchemy — Architecture & Design Decisions

## 1. Infrastructure & Networking (Vagrant + VirtualBox)
All 6 Ubuntu 22.04 LTS VMs run on private network `192.168.56.0/24`:
- `load-balancer` (`192.168.56.10`) — HAProxy HTTP entry point (:80, stats :8404)
- `web-01` (`192.168.56.11`) — Nginx frontend container (:80 from load-balancer only)
- `web-02` (`192.168.56.12`) — Nginx frontend container (:80 from load-balancer only)
- `app-server` (`192.168.56.13`) — Go telemetry API container (:5000 from web nodes only)
- `backup-server` (`192.168.56.14`) — Automated rsync/SSH backups of `app-server`
- `ci-server` (`192.168.56.15`) — Jenkins CI/CD (:8080) + private Docker Registry (:5000)

## 2. Configuration Management (Ansible via `ansible_local`)
- **Decision:** Replace inline shell scripts in `Vagrantfile` with Ansible roles executed via `ansible_local`.
- **Why:** Ansible is idempotent and modular, and `ansible_local` executes inside the Linux guests so the entire stack works cleanly on a Windows host without requiring WSL2 or manual setup.

## 3. Container Registry (Local `registry:2` on `ci-server:5000`)
- **Decision:** Run a private Docker `registry:2` container on `192.168.56.15:5000`.
- **Why:** Keeps CI/CD builds and deploys self-contained on the private network with no external rate limits during blank-slate demos. Docker daemons on `ci-server`, `web-01`, `web-02`, and `app-server` allow `192.168.56.15:5000` via `/etc/docker/daemon.json`.

## 4. CI/CD Pipeline, Testing, Rollback & Alerts (Jenkins + JCasC)
- **Automation:** Jenkins is configured via Jenkins Configuration as Code (JCasC) so plugins, credentials, and the pipeline job exist automatically on boot.
- **Testing:**
  - Unit & Code Quality: `go test ./...` and `go vet ./...`
  - Security Scan: `trivy` scan on built images
  - Performance Test: `ab` / `k6` smoke check against `http://192.168.56.10/api/metrics`
- **Rollback:** Images are tagged with `:${BUILD_NUMBER}`. Failed post-deploy health/performance checks trigger automatic rollback to the previous working tag.
- **Alerts:** Jenkins `post` block sends build/deploy success and failure notifications via Discord webhook.