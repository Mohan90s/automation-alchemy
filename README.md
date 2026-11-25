# Infrastructure Insight

## Multi-Node Linux Telemetry Infrastructure

Infrastructure Insight is a DevOps learning project that builds a local, multi-tier Linux environment across five virtual machines (VMs). It combines Vagrant and VirtualBox for infrastructure provisioning, Docker for application packaging, HAProxy for load balancing, Nginx for the web tier, and a Go API for Linux system metrics.

The project demonstrates practical infrastructure concepts, including Linux administration, virtualization, containerization, reverse proxying, load balancing, network security, monitoring, backup and recovery, and troubleshooting.

## Architecture Overview

The infrastructure consists of five Ubuntu virtual machines connected through a private network.

| Virtual Machine | Private IP | Responsibility |
|---|---|---|
| load-balancer | 192.168.56.10 | HAProxy load balancer |
| web-01 | 192.168.56.11 | Nginx frontend and API reverse proxy |
| web-02 | 192.168.56.12 | Nginx frontend and API reverse proxy |
| app-server | 192.168.56.13 | Dockerized Go telemetry API |
| backup-server | 192.168.56.14 | SSH and rsync backup and recovery |

### Request Flow

```text
                  Browser / Client
                         |
                         | HTTP :80
                         v
                +------------------+
                |  load-balancer   |
                |     HAProxy      |
                +------------------+
                         |
                +--------+--------+
                |                 |
                v                 v
          +-----------+     +-----------+
          |  web-01   |     |  web-02   |
          |   Nginx   |     |   Nginx   |
          +-----------+     +-----------+
                |                 |
                +--------+--------+
                         |
                         v
                 +---------------+
                 |  app-server   |
                 |  Go API :5000 |
                 +---------------+
                         |
                         v
                    Linux /proc

                 +---------------+
                 | backup-server |
                 |  SSH / rsync  |
                 +---------------+
```

HAProxy distributes incoming HTTP requests between the two web servers. Nginx serves the frontend and forwards metrics requests to the Go API running on the application server.

The backup server provides a separate destination for backup and recovery operations.

## Project Features

- **Multi-VM infrastructure:** Five Ubuntu VMs provisioned using Vagrant and VirtualBox.
- **Load balancing:** HAProxy distributes HTTP traffic between two web nodes.
- **Web services:** Dockerized Nginx instances serve the frontend.
- **Backend API:** A Go application exposes Linux system information as JSON.
- **System telemetry:** The API reads selected information from Linux `/proc` files.
- **Network security:** UFW firewall rules restrict access between infrastructure components.
- **Backup and recovery:** SSH-key-authenticated rsync and backup scripts.
- **Containerization:** Docker packages the frontend and backend services.
- **Testing and troubleshooting:** Service checks, API tests, routing verification, and backend tests.

## Technologies Used

| Technology | Purpose |
|---|---|
| Ubuntu Linux | Operating system for virtual machines |
| Vagrant | VM provisioning and management |
| Oracle VirtualBox | Virtualization platform |
| Docker | Application containerization |
| Go | Backend API |
| Nginx | Web server and reverse proxy |
| HAProxy | Load balancing and health checks |
| UFW | Firewall management |
| SSH | Secure remote access |
| rsync | Backup file transfer |
| Git | Version control |

## Requirements

### Host Computer

- Windows 10/11, macOS, or Linux
- Hardware virtualization enabled (Intel VT-x or AMD-V)
- At least 4 CPU cores recommended
- At least 8 GB RAM recommended
- At least 20 GB free disk space recommended

### Software

- Oracle VirtualBox 7.0 or newer
- HashiCorp Vagrant 2.3 or newer
- Docker, as required by the build and provisioning workflow
- OpenSSH
- curl
- Go 1.24 or newer for running backend tests locally

The project uses approximately 3 GB of configured guest RAM across the five VMs. The host operating system and virtualization software also require memory.

## Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/Mohan90s/infrastructure-insight.git
cd infrastructure-insight
```

### 2. Start the Virtual Machines

From the project directory:

```bash
vagrant up
```

### 3. Check VM Status

```bash
vagrant status
```

### 4. Access the Infrastructure

The HAProxy entry point is:

```text
http://192.168.56.10
```

The metrics API is available through the configured web routes:

```text
http://192.168.56.10/metrics
http://192.168.56.10/api/metrics
```

The exact routes and expected responses depend on the current Nginx and backend configuration.

For detailed installation, deployment, testing, and troubleshooting instructions, see **[PROJECT_GUIDE.md](PROJECT_GUIDE.md)**.

## Metrics API

The Go backend exposes Linux system information through the `/metrics` endpoint.

The API reports information such as:

- Server hostname and operating system
- CPU core count
- Linux load averages
- Application memory usage
- System total and available memory
- Client IP information, depending on trusted proxy configuration

Example response structure:

```json
{
  "server": {
    "hostname": "app-server",
    "os": "linux",
    "architecture": "amd64"
  },
  "cpu": {
    "cores": 1,
    "loadAverage1": 0.02,
    "loadAverage5": 0.05,
    "loadAverage15": 0.08
  },
  "memory": {
    "appUsedMB": 4,
    "systemTotalMB": 1024,
    "systemAvailableMB": 512,
    "usagePercent": 50.0
  }
}
```

*The values are illustrative, not live measurements.*

**Important:** The Go API reports information visible to the backend process. It should not be interpreted as centralized monitoring of all five virtual machines.

## Security and Reliability

The project demonstrates several infrastructure security and reliability practices:

- Private networking between virtual machines
- UFW firewall rules
- Restricted service access between infrastructure tiers
- SSH key authentication for backup operations
- HAProxy backend health checks
- Separate backup infrastructure
- Backup restoration procedures

This is a local learning environment, not a production-hardened deployment. Actual firewall rules, authentication, backup schedules, and service configurations should be verified against the current project files.

## Current Scope and Limitations

| Implemented Project Scope | Possible Future Enhancements |
|---|---|
| Five Ubuntu VMs on a private network | Deployment to AWS, Azure, or Google Cloud |
| HAProxy HTTP entry point | Second load balancer with Keepalived |
| Two Dockerized Nginx web nodes | HTTPS/TLS and certificate automation |
| Go telemetry API | Prometheus and Node Exporter |
| UFW network restrictions | Automated security testing |
| SSH and rsync backup workflow | Off-site backups and automated restore testing |
| Manual/local image deployment | CI/CD pipeline and container registry |
| Vagrant provisioning | Ansible configuration management |

The current HAProxy VM is a single point of failure. Although health checks can help route traffic away from an unhealthy web node, they do not protect against failure of the load balancer itself.

## Future Roadmap

### Monitoring and Observability
- [ ] Install Node Exporter on all five VMs.
- [ ] Deploy Prometheus for centralized metrics collection.
- [ ] Configure Grafana dashboards.
- [ ] Add alerts for high resource usage and unavailable hosts.
- [ ] Explore centralized logging.

### Security and Traffic Management
- [ ] Configure HTTPS/TLS.
- [ ] Add and test HAProxy rate limiting.
- [ ] Review firewall rules and trusted proxy handling.
- [ ] Explore high availability for HAProxy.

### Automation and Deployment
- [ ] Introduce Ansible for configuration management.
- [ ] Build a CI pipeline for Go tests and Docker images.
- [ ] Introduce a container registry.
- [ ] Automate deployment and rollback.

### Backup and Resilience
- [ ] Automate backup integrity checks.
- [ ] Perform regular restore tests.
- [ ] Consider encrypted off-site backups.
- [ ] Document recovery objectives and procedures.

## Documentation

| Document | Description |
|---|---|
| [README.md](README.md) | Project overview, architecture, technologies, features, and roadmap |
| [PROJECT_GUIDE.md](PROJECT_GUIDE.md) | Detailed explanations, deployment instructions, testing, troubleshooting, and demonstration runbook |
| [Vagrantfile](Vagrantfile) | Virtual machine infrastructure definition |
| [haproxy/haproxy.cfg](haproxy/haproxy.cfg) | HAProxy frontend, backend, health checks, and statistics configuration |
| [nginx/nginx.conf](nginx/nginx.conf) | Nginx static-file serving and API reverse-proxy configuration |

## Learning Outcomes

Through this project, I gained practical experience with:

- Linux server administration
- Virtualization and multi-VM infrastructure
- Docker images and containers
- Go backend development and HTTP APIs
- Linux system information through `/proc`
- Nginx web serving and reverse proxying
- HAProxy load balancing and health checks
- TCP ports and network troubleshooting
- UFW firewall configuration
- SSH, rsync, backup, and recovery
- Infrastructure documentation and testing

---

**Project:** Infrastructure Insight  
**Author:** Mohan Thapa