Vagrant.configure("2") do |config|
  config.vm.box = "ubuntu/jammy64"
  config.vm.boot_timeout = 900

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

  stats_user    = ENV["HAPROXY_STATS_USER"] || "admin"
  stats_pass    = ENV["HAPROXY_STATS_PASSWORD"].to_s
  jenkins_user  = ENV["JENKINS_ADMIN_USER"] || "admin"
  jenkins_pass  = ENV["JENKINS_ADMIN_PASSWORD"].to_s
  alert_webhook = ENV["ALERT_WEBHOOK_URL"].to_s
  gitea_user    = ENV["GITEA_USER"].to_s
  gitea_token   = ENV["GITEA_TOKEN"].to_s

  if (stats_pass.empty? || jenkins_pass.empty?) && (ARGV & %w[up provision reload]).any?
    abort("ERROR: Please set HAPROXY_STATS_PASSWORD and JENKINS_ADMIN_PASSWORD in your .env file")
  end

  # backup-server and ci-server are defined FIRST so their SSH keys exist before app/web provision
  servers = [
    { name: "backup-server", ip: "192.168.56.14", memory: 1024, cpus: 1 },
    { name: "ci-server",     ip: "192.168.56.15", memory: 4096, cpus: 1 },
    { name: "app-server",    ip: "192.168.56.13", memory: 1536, cpus: 1 },
    { name: "web-01",        ip: "192.168.56.11", memory: 1024, cpus: 1 },
    { name: "web-02",        ip: "192.168.56.12", memory: 1024, cpus: 1 },
    { name: "load-balancer", ip: "192.168.56.10", memory: 1024, cpus: 1 }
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
        vb.customize ["modifyvm", :id, "--paravirtprovider", "minimal"]
      end

      node.vm.provision "ansible_local" do |ansible|
        ansible.config_file = "ansible/ansible.cfg"
        ansible.playbook = "ansible/playbooks/site.yml"
        ansible.inventory_path = "ansible/inventory/hosts.ini"
        ansible.limit = server[:name]
        ansible.extra_vars = {
          ansible_connection: "local",
          haproxy_stats_user: stats_user,
          haproxy_stats_password: stats_pass,
          jenkins_admin_user: jenkins_user,
          jenkins_admin_password: jenkins_pass,
          alert_webhook_url: alert_webhook,
          gitea_user: gitea_user,
          gitea_token: gitea_token
        }
      end
    end
  end
end