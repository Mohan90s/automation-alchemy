pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
    }

    parameters {
        string(
            name: 'ROLLBACK_TAG',
            defaultValue: '',
            description: 'Optional: enter a previous BUILD_NUMBER to roll back to (leave blank for normal CI/CD)'
        )
    }

    environment {
        REGISTRY       = '192.168.56.15:5000'
        ANSIBLE_CONFIG = "${WORKSPACE}/ansible/ansible.cfg"
        LAST_GOOD_FILE = '/var/lib/jenkins/last_good_tag'
        DEPLOY_KEY     = '/var/lib/jenkins/.ssh/id_ed25519'
        LB_URL         = 'http://192.168.56.10'
    }

    stages {
        stage('Prepare Target Tag') {
            steps {
                script {
                    env.TARGET_TAG = params.ROLLBACK_TAG?.trim() ? params.ROLLBACK_TAG.trim() : env.BUILD_NUMBER
                    env.BACKEND_IMAGE = "${env.REGISTRY}/backend:${env.TARGET_TAG}"
                    env.FRONTEND_IMAGE = "${env.REGISTRY}/frontend:${env.TARGET_TAG}"
                    env.PREV_TAG = fileExists(env.LAST_GOOD_FILE) ? readFile(env.LAST_GOOD_FILE).trim() : ''
                    echo "Target image tag: ${env.TARGET_TAG} (previous good tag: ${env.PREV_TAG ?: 'none'})"
                }
            }
        }

        stage('Unit & Code Quality Tests') {
            when {
                expression { !params.ROLLBACK_TAG?.trim() }
            }
            steps {
                sh '''
                    docker run --rm -v "$WORKSPACE/app/backend:/app" -w /app golang:1.24.5-alpine \
                      sh -c "go vet ./... && go test -v ./..."
                '''
            }
        }

        stage('Build Docker Images') {
            when {
                expression { !params.ROLLBACK_TAG?.trim() }
            }
            steps {
                sh '''
                    docker build -t "$BACKEND_IMAGE" "$WORKSPACE/app/backend"
                    docker build -f "$WORKSPACE/app/frontend/Dockerfile" -t "$FRONTEND_IMAGE" "$WORKSPACE"
                '''
            }
        }

        stage('Security Scan (Trivy)') {
            when {
                expression { !params.ROLLBACK_TAG?.trim() }
            }
            steps {
                sh '''
                    docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:latest \
                      image --severity HIGH,CRITICAL --no-progress "$BACKEND_IMAGE"
                    docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:latest \
                      image --severity HIGH,CRITICAL --no-progress "$FRONTEND_IMAGE"
                '''
            }
        }

        stage('Push to Registry') {
            when {
                expression { !params.ROLLBACK_TAG?.trim() }
            }
            steps {
                sh '''
                    docker push "$BACKEND_IMAGE"
                    docker push "$FRONTEND_IMAGE"
                '''
            }
        }

        stage('Deploy with Ansible') {
            steps {
                sh '''
                    ansible-playbook -i "$WORKSPACE/ansible/inventory/hosts.ini" \
                      "$WORKSPACE/ansible/playbooks/site.yml" \
                      --limit app,web \
                      --private-key "$DEPLOY_KEY" \
                      -e "backend_image=$BACKEND_IMAGE frontend_image=$FRONTEND_IMAGE"
                '''
            }
        }

        stage('Health & Performance Tests') {
            steps {
                sh '''
                    sleep 3
                    curl -fsS "$LB_URL/health"
                    curl -fsS "$LB_URL/api/metrics"
                    ab -n 100 -c 10 "$LB_URL/api/metrics"
                '''
                script {
                    writeFile file: env.LAST_GOOD_FILE, text: env.TARGET_TAG
                }
            }
        }
    }

    post {
        success {
            withCredentials([string(credentialsId: 'discord-webhook-url', variable: 'DISCORD_WEBHOOK')]) {
                sh '''
                    if [ -n "$DISCORD_WEBHOOK" ]; then
                      curl -fsS -H "Content-Type: application/json" \
                        -d "{\\"content\\": \\"✅ **Automation Alchemy** build #${BUILD_NUMBER} succeeded (tag: \`${TARGET_TAG}\`).\\"}" \
                        "$DISCORD_WEBHOOK" || true
                    fi
                '''
            }
        }
        failure {
            script {
                if (env.PREV_TAG && env.PREV_TAG != env.TARGET_TAG) {
                    echo "Deployment failed—auto-rolling back to tag ${env.PREV_TAG}..."
                    sh '''
                        ansible-playbook -i "$WORKSPACE/ansible/inventory/hosts.ini" \
                          "$WORKSPACE/ansible/playbooks/site.yml" \
                          --limit app,web \
                          --private-key "$DEPLOY_KEY" \
                          -e "backend_image=${REGISTRY}/backend:${PREV_TAG} frontend_image=${REGISTRY}/frontend:${PREV_TAG}" || true
                    '''
                }
            }
            withCredentials([string(credentialsId: 'discord-webhook-url', variable: 'DISCORD_WEBHOOK')]) {
                sh '''
                    if [ -n "$DISCORD_WEBHOOK" ]; then
                      curl -fsS -H "Content-Type: application/json" \
                        -d "{\\"content\\": \\"❌ **Automation Alchemy** build #${BUILD_NUMBER} FAILED (tag: \`${TARGET_TAG}\`).\\"}" \
                        "$DISCORD_WEBHOOK" || true
                    fi
                '''
            }
        }
    }
}