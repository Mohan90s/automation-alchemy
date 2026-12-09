Vagrant.configure("2") do |config|
  config.vm.box = "ubuntu/jammy64"

  # Load environment variables from local .env file if present
  env_file = File.expand_path(".env", __dir__)
  if File.exist?(env_file)
    File.readlines(env_file).each do |line|
      line = line.strip
      next if line.empty? || line.start_with?("#")
      k, v = line.split("=", 2)
      ENV[k.strip] ||= v.strip if k && v
    end
  end

  stats_user = ENV["HAPROXY_STATS_USER"] || "admin"
  stats_pass = ENV["HAPROXY_STATS_PASSWORD"].to_s
  if stats_pass.empty? && (ARGV & %w[up provision reload]).any?
    abort("ERROR: Please set HAPROXY_STATS_PASSWORD in your .env file")
  end

  # backup-server is defined FIRST so its SSH key is created before app-server provisions
  servers = [
  { name: "backup-server", ip: "192.168.56.14", memory: 1024, cpus: 2 },
  { name: "load-balancer", ip: "192.168.56.10", memory: 1024, cpus: 2 },
  { name: "web-01",        ip: "192.168.56.11", memory: 1024, cpus: 2 },
  { name: "web-02",        ip: "192.168.56.12", memory: 1024, cpus: 2 },
  { name: "app-server",    ip: "192.168.56.13", memory: 1536, cpus: 2 },
  { name: "ci-server",     ip: "192.168.56.15", memory: 4096, cpus: 2 }
]

  servers.each do |server|
    config.vm.define server[:name] do |node|
      node.vm.hostname = server[:name]
      node.vm.network "private_network", ip: server[:ip]
      node.vm.provider "virtualbox" do |vb|
        vb.name = server[:name]
        vb.memory = server[:memory]
        vb.cpus = server[:cpus] || 1
        vb.gui = false
      end

      if server[:name] != "ci-server"
     node.vm.provision "ansible_local" do |ansible|
       ansible.config_file = "ansible/ansible.cfg"
       ansible.playbook = "ansible/playbooks/site.yml"
       ansible.inventory_path = "ansible/inventory/hosts.ini"
       ansible.limit = server[:name]
       ansible.extra_vars = {
         ansible_connection: "local",
         haproxy_stats_user: stats_user,
         haproxy_stats_password: stats_pass
       }
     end
   end
        
      # 6. Jenkins CI/CD Server
      if server[:name] == "ci-server"
        node.vm.provision "shell", inline: <<-SHELL
          set -e

          # Install prerequisites and Java 21
          apt-get update -y
          apt-get install -y fontconfig openjdk-21-jre wget ufw

          # Add official Jenkins LTS repository
          mkdir -p /etc/apt/keyrings
          wget -O /etc/apt/keyrings/jenkins-keyring.asc \
            https://pkg.jenkins.io/debian-stable/jenkins.io-2026.key

          echo "deb [signed-by=/etc/apt/keyrings/jenkins-keyring.asc] https://pkg.jenkins.io/debian-stable binary/" \
            > /etc/apt/sources.list.d/jenkins.list

          # Install Jenkins
          apt-get update -y
          apt-get install -y jenkins

          # Start Jenkins automatically
          systemctl enable --now jenkins

          # Configure firewall
          ufw --force reset
          ufw default deny incoming
          ufw default allow outgoing
          ufw allow 22/tcp
          ufw allow from 192.168.56.1 to any port 8080 proto tcp
          ufw --force enable
        SHELL
      end

    end
  end
end
