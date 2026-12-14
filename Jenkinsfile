pipeline {
    agnet any

    options {
        timestamps()
        disableConcurrentBuilds()
    }

    parameters {
        string(
            name: 'ROLLBACK_TAG',
            defaultValue: '',
            description: 'Optional: enter a previous BUILD_NUMBER TO roll back to (leave blank for normal CI/CD)'
        )
    }

    environment {
        REGISTRY    ='192.168.56.15:5000'
        ANSIBLE_CONFIG = "${WORKSPACE}/ansible/ansible.cfg"
        LAST_GOOD_FILE = '/var/lib/jenkins/last_good_tag'
        DEPLOY_KEY = '/var/lib/jenkins/.ssh/id_ed25519'
        LB_URL = 'http://192.168.56.10'
    }
}