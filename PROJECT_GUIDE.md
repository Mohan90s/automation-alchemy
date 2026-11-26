# Infrastructure Insight – Project Guide

## A Practical Guide to Understanding, Deploying, and Testing the Infrastructure

**Project:** Infrastructure Insight  
**Author:** Mohan Thapa

---

# 1. Introduction

Infrastructure Insight is a multi-node Linux infrastructure project consisting of five virtual machines.

The purpose of this guide is to explain how the infrastructure works, how its components communicate, how to start the environment, and how to verify the main services.

This guide is intended for:

- Project reviewers
- Developers
- DevOps students
- Anyone who wants to understand or test the infrastructure

For the project overview and technology summary, see [README.md](README.md).

# 2. Understand the Infrastructure

Before starting the project, it is useful to understand the responsibility of each virtual machine.

| VM | IP Address | Responsibility |
|---|---|---|
| load-balancer | 192.168.56.10 | Receives incoming HTTP requests and distributes them |
| web-01 | 192.168.56.11 | Hosts the frontend using Nginx |
| web-02 | 192.168.56.12 | Hosts the second frontend using Nginx |
| app-server | 192.168.56.13 | Runs the Go metrics API |
| backup-server | 192.168.56.14 | Stores backups and supports recovery |

All five VMs use the private network:

```text
192.168.56.0/24
```

## 2.1 What Does Each Component Do?

### HAProxy – Load Balancer

HAProxy acts as the entry point for incoming HTTP traffic.

It distributes requests between `web-01` and `web-02` using the configured round-robin algorithm.

It can also use health checks to identify unhealthy web servers.

### Nginx – Web Server

Nginx runs on both web nodes.

Its responsibilities are:

- Serving frontend files
- Receiving browser requests
- Forwarding metrics API requests to the backend

### Go – Application Server

The Go application runs on `app-server`.

It reads selected Linux system information and returns the results as JSON through the `/metrics` endpoint.

### Docker – Containerization

Docker packages the frontend and backend applications into containers.

This helps keep application deployment separate from the underlying VM operating system.

### UFW – Firewall

UFW manages firewall rules on the Linux VMs.

Its intended purpose is to restrict access so that only the necessary infrastructure components can communicate with each other.

### SSH and rsync – Backup

SSH provides authenticated remote access, while rsync transfers backup data between machines.

The backup workflow also includes scripts for backup and restoration.

# 3. Understand the Request Flow

When someone opens the dashboard, the request follows this path:

1. The browser sends an HTTP request to `192.168.56.10`.
2. HAProxy receives the request.
3. HAProxy selects a healthy web server.
4. Nginx serves the frontend.
5. The frontend requests metrics from the API.
6. Nginx forwards the API request to `app-server`.
7. The Go API reads Linux system information.
8. The API returns JSON to the frontend.
9. The dashboard displays the received metrics.

```text
Browser
   |
   v
HAProxy :80
   |
   +----------+
   |          |
   v          v
web-01     web-02
Nginx      Nginx
   |          |
   +-----+----+
         |
         v
    app-server
    Go API :5000
         |
         v
    Linux /proc
```

The backup server operates separately through SSH and rsync.

# 4. Host Computer Requirements

Before deploying the environment, make sure your computer meets the recommended requirements.

## Hardware

- At least 4 CPU cores
- At least 8 GB RAM
- At least 20 GB free disk space
- Hardware virtualization enabled

## Software

- Oracle VirtualBox 7.0 or newer
- HashiCorp Vagrant 2.3 or newer
- Docker, as required by the project's provisioning and image-building workflow
- Git
- OpenSSH
- curl
- Go 1.24 or newer for local backend tests

Check installed versions before continuing:

```powershell
vagrant --version
```

```powershell
git --version
```

```powershell
docker --version
```

```powershell
go version
```

The Go installation is needed locally only if you intend to run the backend tests outside Docker.

# 5. Download the Project

Open PowerShell or a terminal.

Clone the repository:

```bash
git clone https://github.com/Mohan90s/infrastructure-insight.git
```

Move into the project directory:

```bash
cd infrastructure-insight
```

Check the files:

```bash
ls
```

On Windows PowerShell, you can also use:

```powershell
Get-ChildItem
```

# 6. Understand the Project Structure

The repository contains the infrastructure configuration, application code, and supporting scripts.

The main files and directories include:

| File or Directory | Purpose |
|---|---|
| `Vagrantfile` | Defines the five virtual machines |
| `app/backend/` | Go backend application |
| `app/frontend/` | Frontend application |
| `nginx/` | Nginx configuration |
| `haproxy/` | HAProxy configuration |
| Backup scripts | Backup and restore operations |
| `README.md` | Project overview |
| `PROJECT_GUIDE.md` | Detailed project instructions |

The exact directory structure may change as the project develops. Check the repository before following a path or command.

# 7. Understand the Vagrantfile

The `Vagrantfile` acts as our Infrastructure as Code (IaC) blueprint. It defines how each of the five virtual machines is initialized, networked, and provisioned with its required packages and software.

## 7.1 Server Roles and Hardware Allocation

The project provisions five dedicated Ubuntu 22.04 LTS (`ubuntu/jammy64`) VMs on the private subnet `192.168.56.0/24`:

| VM Name | Private IP | RAM | vCPU | Main Software | Specific Responsibility |
|---|---|---:|---:|---|---|
| `load-balancer` | `192.168.56.10` | 512 MB | 1 | HAProxy, UFW | Public HTTP entry point; round-robin balancing to web nodes; stats on 8404 |
| `web-01` | `192.168.56.11` | 512 MB | 1 | Docker, Nginx, UFW | Hosts frontend container; serves static assets; reverse-proxies `/api/metrics` |
| `web-02` | `192.168.56.12` | 512 MB | 1 | Docker, Nginx, UFW | Identical second web node; ensures high availability through load balancing |
| `app-server` | `192.168.56.13` | 1024 MB | 1 | Docker, Go API, UFW | Runs containerized Go backend; collects `/proc` telemetry; listens on 5000 |
| `backup-server` | `192.168.56.14` | 512 MB | 1 | Rsync, Cron, SSH, UFW | Dedicated backup node; runs automated weekly backups and restore routines |
| **Total** | | **3072 MB** | **5** | | |

## 7.2 What the Vagrantfile Configures Automatically

During `vagrant up` or `vagrant provision`, the Vagrantfile automates:
1. **Base User Setup:** Creates a dedicated `devops` user across all VMs and configures strict `chmod 700` `.ssh` permissions.
2. **Docker Engine Installation:** Installs Docker on `web-01`, `web-02`, and `app-server`, adding `vagrant` and `devops` to the `docker` group.
3. **Automated Container Builds:**
   - On `web-01` & `web-02`: Builds `frontend:0.2` from `/vagrant` root context and starts containers with static `--hostname web-01/02`.
   - On `app-server`: Builds `backend:latest` using a multi-stage Dockerfile and starts it with `--restart unless-stopped -p 5000:5000`.
4. **Firewall & Security Rules:**
   - Enforces UFW default-deny incoming policies on all five machines.
   - Installs a persistent `docker-firewall.service` on nodes to inject `DOCKER-USER` iptables rules, preventing Docker from bypassing UFW.
5. **Backup & Key Automation:**
   - On `backup-server`: Generates an SSH keypair for `devops`, places the public key in `.vagrant/keys/backup_key.pub`, and installs `backup-devops.sh` and `restore-devops.sh`.
   - On `app-server`: Authorizes `backup_key.pub` into `/home/devops/.ssh/authorized_keys` so backups run unattended without passwords.

# 8. Configure Environment Variables

If the current HAProxy configuration uses environment variables for statistics authentication, create a `.env` file in the project root.

Example:

```ini
HAPROXY_STATS_USER=admin
HAPROXY_STATS_PASSWORD=replace_with_a_strong_unique_password
```

Make sure `.env` is excluded by `.gitignore`.

Do not commit real passwords, private keys, or access tokens to Git.

Only create these variables if they are actually read by the current Vagrantfile or provisioning scripts.

# 9. Start the Virtual Machines

From the project root, run:

```powershell
vagrant up
```

Vagrant will create and provision the virtual machines according to the Vagrantfile.

The first startup may take time because the required base images and packages may need to be downloaded and installed.

After provisioning, check the VM status:

```powershell
vagrant status
```

Confirm that the expected VMs are running.

A running VM does not automatically prove that all its application services are healthy. Those services must be checked separately.

# 10. Connect to a Virtual Machine

To connect to the application server:

```powershell
vagrant ssh app-server
```

To connect to the load balancer:

```powershell
vagrant ssh load-balancer
```

To connect to either web server:

```powershell
vagrant ssh web-01
```

```powershell
vagrant ssh web-02
```

To connect to the backup server:

```powershell
vagrant ssh backup-server
```

Once connected, you are inside the selected Linux VM.

# 11. Verify Docker Containers

Inside the relevant VM, list running containers:

```bash
docker ps
```

List all containers, including stopped ones:

```bash
docker ps -a
```

Inspect the logs of a container:

```bash
docker logs <container-name>
```

For example, if the backend container is named `backend`:

```bash
docker logs backend
```

Use the actual container names defined by the project.

If a container is not running, inspect its logs before attempting to restart it.

# 12. Verify the Web Servers and Load Balancer

The HAProxy entry point is:

```text
http://192.168.56.10
```

From Windows PowerShell, test the entry point:

```powershell
curl.exe -i http://192.168.56.10/
```

If a health endpoint is configured, test it:

```powershell
curl.exe -i http://192.168.56.10/health
```

The exact expected response depends on the configured Nginx and HAProxy health-check paths.

To test the web servers directly from the load balancer:

```powershell
vagrant ssh load-balancer -c "curl -i http://192.168.56.11/health"
```

```powershell
vagrant ssh load-balancer -c "curl -i http://192.168.56.12/health"
```

Direct requests from the host to the web nodes may be blocked intentionally by UFW.

## 12.1 Understand Round-Robin Load Balancing

Round-robin distributes new requests in rotation across available backend servers.

Example:

```text
Request 1 -> web-01
Request 2 -> web-02
Request 3 -> web-01
Request 4 -> web-02
```

This is the expected scheduling pattern for equally configured healthy backends, not a guarantee that every observed request will alternate exactly.

## 12.2 Verify Which Web Server Responded

If the Nginx configuration adds an `X-Web-Server` response header, run:

```powershell
for ($i=1; $i -le 6; $i++) {
    curl.exe -sI http://192.168.56.10/ | Select-String "X-Web-Server"
}
```

Check whether both web nodes appear in the responses.

If the header is not configured, this test cannot identify which web node handled the request.

# 13. Test the Metrics API

The Go backend exposes the `/metrics` endpoint.

From a machine allowed to access the application server:

```bash
curl -i http://192.168.56.13:5000/metrics
```

From Windows PowerShell, you can also test the API through HAProxy and Nginx:

```powershell
curl.exe -i http://192.168.56.10/metrics
```

```powershell
curl.exe -i http://192.168.56.10/api/metrics
```

The two browser-facing paths should be tested against the current Nginx configuration.

A successful response should contain HTTP success status and valid JSON.

## 13.1 Understand the Metrics

The backend can report:

- Server hostname
- Operating system and architecture
- CPU core count
- Linux load averages
- Go application memory usage
- System total memory
- System available memory
- Client IP information

Important distinctions:

- Linux load average is not the same as CPU utilization percentage.
- Go runtime memory is not necessarily the same as total process memory.
- The backend's system information describes the Linux environment visible to the Go process.
- The API does not automatically monitor all five VMs.

# 14. Understand Ports and Docker Networking

Ports allow applications and services to communicate over a network.

The main ports in this project are:

| Port | Purpose |
|---|---|
| 22 | SSH |
| 80 | HTTP |
| 443 | HTTPS, if configured |
| 5000 | Go backend API |
| 8404 | HAProxy statistics, if enabled |
| 9100 | Possible future Node Exporter port |

A listed port does not prove that a service is currently running. Check the actual listening sockets.

## 14.1 Docker Port Mapping

Consider this command:

```bash
docker run -d --name backend -p 5000:5000 backend:latest
```

The syntax is:

```text
-p HOST_PORT:CONTAINER_PORT
```

The first port is the port on the VM. The second port is the port inside the container.

For example:

```bash
docker run -d --name backend -p 5001:5000 backend:latest
```

This maps VM port `5001` to container port `5000`.

The application can continue listening on port `5000` inside the container.

If the host port changes, related Nginx upstream destinations and firewall rules may also need to change.

## 14.2 Check Listening Ports

Inside a Linux VM:

```bash
sudo ss -tulnp
```

To check port 5000:

```bash
sudo ss -tulnp | grep ':5000'
```

Option meanings:

- `-t`: TCP
- `-u`: UDP
- `-l`: Listening sockets
- `-n`: Numeric addresses and ports
- `-p`: Process information

To inspect a remote port:

```bash
nc -zv 192.168.56.13 5000
```

# 15. Verify Firewall Rules

The project uses UFW to control incoming network traffic.

Check firewall status on each VM:

```bash
sudo ufw status verbose
```

The intended network policy is:

| VM | Intended Access |
|---|---|
| load-balancer | HTTP on TCP 80; restricted statistics access if enabled |
| web-01 | HTTP from the load balancer |
| web-02 | HTTP from the load balancer |
| app-server | API access from the web nodes; required SSH access |
| backup-server | Required SSH access |

The actual rules must be checked on each VM.

A good firewall test checks both:

1. Whether an authorized machine can connect.
2. Whether an unauthorized machine is blocked.

# 16. Understand Backup and Recovery

The backup workflow uses SSH key authentication and rsync.

The general process is:

1. The backup server connects to the application server using SSH.
2. The backup script transfers the selected data using rsync or the configured archive workflow.
3. Backup files are stored on the backup server.
4. A restoration script can be used to recover the selected data.

Check the backup scripts before executing them to confirm the source, destination, user, and paths.

Useful checks include:

```bash
ls -lah <backup-directory>
```

Review the backup logs and timestamps.

## 16.1 SSH Key Permissions

SSH private keys must have restrictive permissions.

Typical permissions are:

```bash
chmod 700 ~/.ssh
chmod 600 ~/.ssh/<private-key>
```

The public key should be installed on the remote server as required by the backup configuration.

Do not share or commit private keys.

## 16.2 Test Restoration Carefully

Before running a restore script:

- Read the script.
- Confirm the source archive.
- Confirm the destination path.
- Understand whether existing files can be overwritten.
- Prefer a safe test directory when possible.

A backup is not proven useful until restoration has been tested successfully.

# 17. Run Backend Tests

To test the Go backend locally, open a terminal in the backend directory.

Run:

```bash
go test -v -count=1 ./...
```

Run static analysis:

```bash
go vet ./...
```

The Go version must meet the project's requirements.

Record the actual test results when demonstrating or reviewing the project.

# 18. Engineering Challenges and Lessons Learned

The development of Infrastructure Insight involved several practical challenges.

## 18.1 Docker Build Context

**Problem:** The frontend Dockerfile needed files from more than one directory.

**Lesson:** Docker can only access files within the selected build context. The `-f` option selects the Dockerfile; it does not change the build context.

Example:

```bash
docker build -f app/frontend/Dockerfile -t frontend:0.2 .
```

Run from the repository root if the Dockerfile expects files from both the frontend and Nginx directories.

## 18.2 Nginx Route Alignment

**Problem:** The frontend requested `/api/metrics`, while some tests used `/metrics`.

**Lesson:** Frontend routes, Nginx locations, backend routes, and test commands must agree.

## 18.3 Forwarded Client IP

**Problem:** When a request passes through HAProxy and Nginx, the Go backend may see the address of the last proxy rather than the original client.

**Lesson:** Forwarded headers must be configured consistently. The backend should trust only known proxies and must not blindly trust client-supplied `X-Forwarded-For` values.

## 18.4 Vagrant Provisioning Order

**Problem:** Some setup operations depend on another VM being ready first.

**Lesson:** A VM being powered on does not necessarily mean SSH or its services are ready. Provisioning dependencies and service readiness must be handled separately.

## 18.5 Identifying Web Nodes

**Problem:** Container hostnames may not clearly identify which web VM handled a request.

**Lesson:** Meaningful container hostnames or a response header such as `X-Web-Server` make troubleshooting easier.

## 18.6 Port Conflicts

**Problem:** Docker may report `address already in use` when another process is already using a host port.

**Troubleshooting:**

```bash
sudo ss -tulnp
docker ps
docker ps -a
```

Identify the process before deciding whether to stop it or change the port mapping.

Never terminate an unknown process simply to free a port.

## 18.7 Image Build Versus Container Deployment

**Problem:** Building a Docker image does not mean the application is running on the target VM.

**Lesson:** An image must be made available on the target VM, loaded if necessary, and used to create and start a container. Then inspect its status, logs, and service endpoint.

## 18.8 Automated Backup Challenges

**Problem:** Automated SSH and rsync backups can fail because of interactive host-key prompts, incorrect file permissions, or ownership restrictions.

**Approach:** The project uses SSH host-key handling, restrictive key permissions, and appropriate ownership for the backup workflow.

**Lesson:** Automated background jobs should not depend on interactive input. Backups should also be tested through restoration.

# 19. Troubleshooting

| Problem | Possible Cause | What to Check |
|---|---|---|
| `vagrant up` fails | VirtualBox or Vagrant issue | Versions, virtualization, and Vagrant output |
| VM cannot start | Insufficient resources | Available RAM, CPU, and disk space |
| Container is missing | Provisioning or deployment issue | `docker ps -a` |
| Container exits | Application or configuration error | `docker logs <container-name>` |
| API does not respond | Backend or network issue | Container status, port 5000, UFW |
| Website does not load | HAProxy or Nginx issue | HAProxy status, Nginx logs, port 80 |
| Web node is unreachable | Firewall or service issue | UFW and listening sockets |
| Docker reports port conflict | Host port already in use | `sudo ss -tulnp` |
| Backup fails | SSH, permission, or path issue | SSH key permissions, ownership, backup logs |

Always identify the cause before changing firewall rules, stopping services, or deleting containers.

# 20. Manage the Virtual Machines

Run these commands from the host computer in the project directory.

### Check status

```powershell
vagrant status
```

### Suspend the VMs

```powershell
vagrant suspend
```

### Resume suspended VMs

```powershell
vagrant resume
```

### Shut down the VMs

```powershell
vagrant halt
```

### Destroy the VMs

```powershell
vagrant destroy -f
```

**Warning:** Destroying the VMs removes the Vagrant-managed virtual machines. Make sure important data and backups are safe before doing this.

# 21. Project Demonstration Checklist

Use this checklist when presenting the project to a reviewer.

- [ ] Explain the purpose of Infrastructure Insight.
- [ ] Show the five-VM architecture.
- [ ] Explain the responsibility of each VM.
- [ ] Show the Vagrantfile and private network configuration.
- [ ] Run `vagrant status`.
- [ ] Show the running Docker containers.
- [ ] Demonstrate the HAProxy entry point.
- [ ] Explain how requests reach the two web nodes.
- [ ] Test the Go metrics API.
- [ ] Explain the difference between load average and CPU utilization.
- [ ] Show the UFW firewall status.
- [ ] Explain the SSH and rsync backup workflow.
- [ ] Demonstrate backend tests.
- [ ] Explain the project's current limitations and future improvements.

# 22. Conclusion

Infrastructure Insight brings together several important DevOps technologies in one local environment.

By building and testing this project, the developer can demonstrate practical knowledge of Linux, virtualization, Docker, Go, Nginx, HAProxy, networking, firewall configuration, and backup and recovery.

The project also provides a foundation for future improvements, including centralized monitoring, infrastructure automation, CI/CD, TLS, and high availability.

---

**Project:** Infrastructure Insight  
**Author:** Mohan Thapa