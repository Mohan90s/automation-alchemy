# Infrastructure Insight
## Multi-Node Linux Telemetry Infrastructure

Infrastructure Insight is a DevOps learning project that builds a local, multi-tier Linux environment across five virtual machines (VMs). It combines Vagrant and VirtualBox for infrastructure, Docker for application packaging, HAProxy for traffic distribution, Nginx for the web tier, and a Go API for Linux system metrics.

The project demonstrates practical infrastructure concepts, including provisioning, service deployment, reverse proxying, load balancing, network isolation, monitoring, backup and recovery, and troubleshooting.

---

## 1. Project Objectives

The primary objectives of **Infrastructure Insight** are:
- **Build a Linux system monitoring dashboard:** Develop a full-stack diagnostic application that collects and displays real-time Linux system metrics (CPU load averages, memory utilization, uptime, hostname, and client IP).
- **Build and manage multi-node infrastructure:** Learn how to design, automate, and operate a complete multi-tier infrastructure across multiple virtual machines using modern DevOps tools and practices.

The specific supporting objectives are:

- **Infrastructure provisioning:** Build and manage five Ubuntu virtual machines using Vagrant and VirtualBox.
- **Load balancing:** Configure HAProxy to distribute incoming HTTP traffic between two web servers.
- **Web server deployment:** Deploy Nginx using Docker to serve frontend content and forward API requests.
- **Backend development:** Build a Go-based API that collects selected Linux system information from `/proc`.
- **Containerization:** Package and run application services using Docker.
- **Network security:** Configure private networking and UFW firewall rules to restrict access between infrastructure components.
- **Backup and recovery:** Implement SSH-key-based backup operations using `rsync` and test recovery procedures.
- **Troubleshooting and verification:** Test infrastructure services, network connectivity, application responses, load balancing, and backup operations.

The project also aims to strengthen practical knowledge of Linux administration, networking, Docker, infrastructure automation, and technical documentation.

## 2. Project Scope

This section defines what is included in the current implementation and what is planned for future development.

### 2.1 Current Project Scope

The project consists of a complete multi-tier infrastructure across five dedicated Linux servers, each with its own distinct responsibility:
- **1 Load Balancer (`load-balancer`):** Uses HAProxy to distribute incoming HTTP traffic between the web nodes and monitor backend health.
- **2 Web Servers (`web-01` and `web-02`):** Run Dockerized Nginx instances to host the frontend user interface and reverse-proxy API requests.
- **1 Application Server (`app-server`):** Runs the Dockerized Go backend application that collects system telemetry from `/proc` and serves it as JSON.
- **1 Dedicated Backup Server (`backup-server`):** An isolated host configured for automated scheduled backups and disaster recovery restoration using `rsync` over SSH.
- **Linux Firewall & Security:** Enforced across all nodes using UFW default-deny policies, Docker `DOCKER-USER` iptables protection, and restricted SSH access.

| Component | Implementation | Detail |
|---|---|---|
| Infrastructure | Five Ubuntu 22.04 LTS VMs | Orchestrated via Vagrant & VirtualBox |
| Network | Private subnet (`192.168.56.0/24`) | Static IP assignments (.10 to .14) |
| Load Balancing | HAProxy on `load-balancer` | Round-robin distribution & health checks |
| Web Tier | Nginx containers on `web-01` & `web-02` | Serves frontend SPA & proxies `/api/metrics` |
| Application Tier | Go container on `app-server` | Collects Linux kernel stats on port 5000 |
| Backup & Recovery | `backup-server` | Automated weekly rsync snapshots & restore script |
| Network Security | UFW & `DOCKER-USER` iptables | Default-deny policy with strict port whitelisting |

### 2.2 Out of Scope / Future Enhancements

The following features are not part of the current implementation unless separately developed and verified.

| Future Enhancement | Purpose |
|---|---|
| Cloud deployment | Deploy infrastructure to AWS, Azure or Google Cloud |
| High availability | Add a second load balancer and Keepalived failover |
| Centralized monitoring | Use Prometheus and Node Exporter to monitor all five VMs |
| Visualization | Build Grafana dashboards |
| HTTPS/TLS | Configure encrypted web traffic and certificate automation |
| CI/CD | Automate testing, image building and deployment |
| Configuration management | Introduce Ansible |
| Advanced security | Add rate limiting and further security controls |
| Backup resilience | Add off-site backups and regular automated restore tests |

### 2.3 Architecture Limitations

The current infrastructure has one HAProxy VM, which is a single point of failure (SPOF). Although HAProxy can route traffic away from an unhealthy web server when health checks work correctly, failure of the load balancer itself can interrupt access to the application.

The Go API currently reports system information visible to the backend environment. It does not automatically monitor all five virtual machines. Centralized monitoring is a planned enhancement.

---

## 3. Documentation

| Document | Purpose |
|---|---|
| [README.md](README.md) | Project objectives, scope, architecture, requirements, technologies, limitations and overview |
| [PROJECT_GUIDE.md](PROJECT_GUIDE.md) | Step-by-step installation, configuration, deployment, testing and troubleshooting |
| [Vagrantfile](Vagrantfile) | Virtual machine infrastructure definition |
| [haproxy/haproxy.cfg](haproxy/haproxy.cfg) | HAProxy configuration |
| [nginx/nginx.conf](nginx/nginx.conf) | Nginx configuration |

---

## 4. Requirements

### Host Computer

- Windows 10/11, macOS or Linux.
- Hardware virtualization enabled (Intel VT-x or AMD-V).
- At least 4 CPU cores recommended.
- At least 8 GB RAM recommended.
- At least 20 GB free disk space recommended.

### Software

- Oracle VirtualBox 7.0 or newer.
- HashiCorp Vagrant 2.3 or newer.
- Docker.
- OpenSSH.
- `curl` (`curl.exe` in Windows PowerShell).
- Go 1.24 or newer for running backend tests locally.

---

## 5. Infrastructure Architecture

| Virtual Machine | Private IP | Responsibility |
|---|---|---|
| load-balancer | 192.168.56.10 | HAProxy |
| web-01 | 192.168.56.11 | Nginx web server |
| web-02 | 192.168.56.12 | Nginx web server |
| app-server | 192.168.56.13 | Go telemetry API |
| backup-server | 192.168.56.14 | Backup and recovery |

### Request Flow

```mermaid
flowchart TD
    Client["Web Browser / Client"]
    LB["load-balancer<br/>192.168.56.10<br/>(HAProxy :80)"]
    WEB1["web-01<br/>192.168.56.11<br/>(Nginx Frontend)"]
    WEB2["web-02<br/>192.168.56.12<br/>(Nginx Frontend)"]
    APP["app-server<br/>192.168.56.13<br/>(Go API :5000)"]
    PROC["Linux /proc"]
    BKP["backup-server<br/>192.168.56.14<br/>(Rsync / SSH :22)"]

    Client -->|HTTP :80| LB
    LB -->|Round-Robin| WEB1
    LB -->|Round-Robin| WEB2
    WEB1 -->|/api/metrics| APP
    WEB2 -->|/api/metrics| APP
    APP -->|Reads system metrics| PROC
    BKP -.->|Weekly SSH Pull Backup| APP
```

1. A browser sends an HTTP request to the HAProxy entry point.
2. HAProxy distributes requests between the available web servers.
3. Nginx serves the frontend.
4. Nginx forwards API requests to the Go backend.
5. The Go API reads selected Linux system information and returns JSON.
6. The frontend retrieves the API data and updates the dashboard.

---

## 6. Technologies Used

- **Vagrant:** Virtual machine provisioning and management.
- **VirtualBox:** Virtualization platform.
- **Ubuntu Linux:** Operating system for the virtual machines.
- **Docker:** Application containerization.
- **HAProxy:** Load balancing.
- **Nginx:** Web server and reverse proxy.
- **Go:** Backend API development.
- **UFW:** Firewall management.
- **SSH and rsync:** Secure remote access and backup operations.
- **Git and GitHub:** Version control and project hosting.

---

## 7. Quick Start

Clone the repository:

```bash
git clone https://github.com/Mohan90s/infrastructure-insight.git
```

Enter the project directory:

```bash
cd infrastructure-insight
```

Start the virtual machines:

```bash
vagrant up
```

Check their status:

```bash
vagrant status
```

For detailed instructions, follow [PROJECT_GUIDE.md](PROJECT_GUIDE.md).

---

## 8. Metrics API

The Go backend exposes Linux system information through the `/metrics` endpoint.

The Nginx configuration also provides `/api/metrics` as a browser-facing route to the backend.

The API reports selected information such as:

- Server hostname and operating system.
- CPU core count and Linux load averages.
- Application memory usage.
- System total and available memory.
- Client IP information, depending on proxy configuration.

The metrics represent the Linux environment visible to the Go backend, not all five VMs.

---

## 9. Security and Limitations

The project includes private networking, UFW firewall restrictions, SSH-based access and backup operations.

Important limitations:

- The single HAProxy instance is a single point of failure.
- Centralized monitoring of all five VMs is not currently included.
- This is a local learning environment, not a production-hardened infrastructure deployment.
- Firewall rules, credentials, proxy trust and backup procedures must be verified against the actual configuration.

---

## 10. Engineering Challenges and Lessons Learned

During development, several practical infrastructure challenges were addressed:

- Docker build-context configuration.
- Aligning frontend, Nginx and backend API routes.
- Understanding forwarded client IP addresses through multiple proxies.
- Managing Vagrant provisioning order and SSH readiness.
- Identifying individual Dockerized web servers.
- Troubleshooting port conflicts and Docker port mappings.
- Understanding the difference between building an image and deploying a container.
- Automating SSH and rsync backups.
- Testing data restoration rather than relying only on successful backup creation.

These challenges helped develop practical troubleshooting and infrastructure administration skills.

---

## 11. Future Development Roadmap

Planned improvements include:

- Centralized monitoring with Prometheus and Node Exporter.
- Grafana dashboards for all five virtual machines.
- HTTPS/TLS configuration.
- A second load balancer with Keepalived.
- CI/CD automation.
- Ansible configuration management.
- More comprehensive security testing.
- Automated backup verification and restore testing.

---

## 12. Learning Outcomes

This project provides practical experience in:

- Linux server administration.
- Virtualization and infrastructure provisioning.
- Docker images and containers.
- Go backend development and Linux system metrics.
- Nginx and reverse proxy configuration.
- HAProxy load balancing and health checks.
- Networking, ports and firewall management.
- SSH, rsync, backup and recovery.
- Infrastructure troubleshooting and technical documentation.

---

**Project:** Infrastructure Insight  
**Author:** Mohan Thapa