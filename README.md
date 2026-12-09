# Automation Alchemy

Automated multi-node Linux infrastructure and CI/CD setup for a full-stack diagnostic web application (HAProxy, Nginx, Go API, Docker, Ansible, Vagrant, and Jenkins).

---

## 1. Project Overview

Automation Alchemy provisions and hardens six Ubuntu 22.04 virtual machines from scratch using **Vagrant + VirtualBox** and configures them with **Ansible** (`ansible_local`).

| VM | Private IP | Role |
|---|---|---|
| `load-balancer` | `192.168.56.10` | HAProxy HTTP load balancer (`:80`) & stats (`:8404`) |
| `web-01` | `192.168.56.11` | Dockerized Nginx frontend & `/api/metrics` proxy |
| `web-02` | `192.168.56.12` | Dockerized Nginx frontend & `/api/metrics` proxy |
| `app-server` | `192.168.56.13` | Dockerized Go Linux telemetry API (`:5000`) |
| `backup-server` | `192.168.56.14` | Automated weekly `rsync`/SSH backups & restore scripts |
| `ci-server` | `192.168.56.15` | Jenkins CI/CD server (`:8080`) |

### Request Flow

```mermaid
flowchart LR
    User["Browser / Client"] -->|"HTTP :80"| LB["load-balancer (HAProxy)"]
    LB -->|"Round-Robin :80"| WEB1["web-01 (Nginx)"]
    LB -->|"Round-Robin :80"| WEB2["web-02 (Nginx)"]
    WEB1 -->|"/api/metrics :5000"| APP["app-server (Go API)"]
    WEB2 -->|"/api/metrics :5000"| APP
    BKP["backup-server"] -.->|"rsync / SSH :22"| APP
```

---

## 2. Project Structure

```text
automation-alchemy/
├── Vagrantfile                 # Defines the 6 VMs, private network, and provisioning
├── .env.example                # Environment variable template (copy to .env)
├── ansible/
│   ├── ansible.cfg             # Ansible inventory and roles path
│   ├── inventory/hosts.ini     # Host groups for all 6 VMs
│   ├── playbooks/site.yml      # Master playbook mapping roles to hosts
│   └── roles/
│       ├── common/             # devops user, SSH hardening, fail2ban, UFW baseline
│       ├── docker/             # Docker engine + local registry trust
│       ├── load_balancer/      # HAProxy template, validation, and firewall rules
│       ├── web/                # Frontend container + DOCKER-USER port 80 firewall
│       ├── app/                # Go backend container + DOCKER-USER port 5000 firewall
│       └── backup/             # SSH keygen, rsync backup/restore scripts, weekly cron
├── app/
│   ├── backend/                # Go telemetry API, unit tests, and Dockerfile
│   └── frontend/               # Static UI (HTML/CSS/JS) and Dockerfile
├── nginx/nginx.conf            # Nginx reverse-proxy and health endpoint config
└── docs/architecture.md        # Architecture and tooling design decisions
```

---

## 3. Prerequisites

* Windows 10/11, macOS, or Linux (hardware virtualization enabled)
* Oracle VirtualBox 7.0+
* HashiCorp Vagrant 2.3+
* Git and OpenSSH

---

## 4. Setup & Installation

1. **Clone the repository:**
   ```bash
   git clone https://gitea.kood.tech/mohanthapa/automation-alchemy.git
   cd automation-alchemy
   ```

2. **Create your local `.env` file** from the template and set strong passwords:
   ```powershell
   Copy-Item .env.example .env
   ```
   Edit `.env` and fill in `HAPROXY_STATS_USER`, `HAPROXY_STATS_PASSWORD`, `JENKINS_ADMIN_USER`, `JENKINS_ADMIN_PASSWORD`, and `ALERT_WEBHOOK_URL`.

3. **Start and provision the VMs:**
   ```powershell
   vagrant up
   ```
   *(Or bring up individual VMs in order: `vagrant up backup-server load-balancer app-server web-01 web-02 --provision`.)*

---

## 5. Usage & Verification

* **Dashboard (via HAProxy):** `http://192.168.56.10`
* **HAProxy Stats (host-only):** `http://192.168.56.10:8404`
* **Jenkins UI (host-only):** `http://192.168.56.15:8080`

Quick health and API checks from PowerShell:
```powershell
curl.exe -i http://192.168.56.10/health
curl.exe -s http://192.168.56.10/api/metrics
```

Run Go backend unit tests locally (if Go is installed):
```powershell
cd app\backend
go test ./...
```

---

## 6. Security Highlights

* **UFW default-deny incoming** across all VMs, opening only required ports (`22`, `80`, `5000`, `8080`, `8404`).
* **`DOCKER-USER` iptables rules** on `web-01`, `web-02`, and `app-server` so published Docker ports cannot bypass UFW.
* **SSH hardening:** `PermitRootLogin no`, key-based authentication only, and `fail2ban` enabled.
* **Secrets excluded:** `.env` and `.vagrant/` are ignored by `.gitignore`.

---

## 7. Planned Next Steps (CI/CD & Full Automation)

* Automate `ci-server` with an Ansible `ci` role, private Docker `registry:2`, and Jenkins Configuration as Code (JCasC).
* Add `Jenkinsfile` (unit/quality tests, `trivy` security scan, build & push, deploy, performance test, auto-rollback, and Discord webhook alerts).
* Add a one-click blank-slate launch script in `scripts/`.
