SHORTENER DEVOPS ON AWS EC2

Deploying a containerized URL shortener stack on an AWS EC2 Ubuntu server using Docker Compose and Nginx. The application image (agbaraoluwa07/shortener-devops:latest) is pulled from Docker Hub and runs alongside PostgreSQL, Redis, and Nginx.

ARCHITECTURE

HTTP traffic comes in on port 80 through Nginx, gets forwarded over the internal Docker network to the app on port 8000, and uses PostgreSQL for persistent storage and Redis for caching.

Client (HTTP :80)
       |
       v
+----------------------+
| nginx (:80)          |  nginx:1.27-alpine
+----------+-----------+
           | proxy_pass http://app:8000
           v
+----------------------+
| app (:8000)          |  agbaraoluwa07/shortener-devops:latest
+-----+----------+-----+
      |          |
      v          v
+----------+ +------------+
| redis    | | db         |  Volume: pgdata
| redis:7  | | postgres:16|
+----------+ +------------+

SERVICES

- nginx: Runs nginx:1.27-alpine on port 80 and forwards requests to http://app:8000 with Host, X-Real-IP, X-Forwarded-For, and X-Forwarded-Proto headers.
- app: Runs agbaraoluwa07/shortener-devops:latest on port 8000, waits on db and redis, and uses restart: unless-stopped.
- db: Runs postgres:16-alpine using values from .env and stores data in the pgdata volume (/var/lib/postgresql/data).
- redis: Runs redis:7-alpine on the Compose network with restart: unless-stopped.

FOLDER STRUCTURE

shortener-devops-deploy/
├── .env                 # PostgreSQL credentials (keep out of Git)
├── docker-compose.yml   # Services and pgdata volume
└── nginx/
    └── default.conf     # Port 80 reverse proxy config

SETUP AND DEPLOYMENT

SSH and EC2 Access
Reused Ecommerce.pem when launching the Ubuntu instance, copied it into ~/.ssh/Ecommerce.pem from Git Bash, locked permissions with chmod 400, and connected over SSH.

mkdir -p ~/.ssh
cp /c/Users/*/Downloads/Ecommerce.pem ~/.ssh/Ecommerce.pem
chmod 400 ~/.ssh/Ecommerce.pem
ssh -i ~/.ssh/Ecommerce.pem ubuntu@<EC2_PUBLIC_IP>

Install Docker and Compose
Installed Docker and the Compose v2 plugin on Ubuntu, added ubuntu to the docker group, and refreshed group permissions with newgrp docker.

sudo apt update && sudo apt install -y docker.io docker-compose-v2
sudo usermod -aG docker ubuntu
newgrp docker
docker --version
docker compose version

Configuration Files
Move into ~/shortener-devops-deploy, create nginx/, and set up .env, nginx/default.conf, and docker-compose.yml.

cd ~/shortener-devops-deploy
mkdir -p nginx

.env:
POSTGRES_DB=shortener_db
POSTGRES_USER=shortener_user
POSTGRES_PASSWORD=your_strong_password

nginx/default.conf:
server {
    listen 80;
    server_name _;

    location / {
        proxy_pass http://app:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

docker-compose.yml:
services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: ${POSTGRES_DB}
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - pgdata:/var/lib/postgresql/data
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    restart: unless-stopped

  app:
    image: agbaraoluwa07/shortener-devops:latest
    expose:
      - "8000"
    depends_on:
      - db
      - redis
    restart: unless-stopped

  nginx:
    image: nginx:1.27-alpine
    ports:
      - "80:80"
    volumes:
      - ./nginx/default.conf:/etc/nginx/conf.d/default.conf:ro
    depends_on:
      - app
    restart: unless-stopped

volumes:
  pgdata:

Pull, Start, and Verify
docker compose pull
docker compose up -d
docker compose ps
curl -i http://localhost

DAY-TO-DAY COMMANDS

docker compose pull
docker compose up -d
docker compose ps
docker compose logs -f app
docker compose logs -f nginx
docker compose down
exit
aws ec2 stop-instances --instance-ids <INSTANCE_ID>

ISSUES SOLVED

- Empty $USER in Git Bash path: cp /c/Users/$USER/Downloads/Ecommerce.pem threw No such file or directory because $USER was empty. Used /c/Users/*/Downloads/Ecommerce.pem to copy Ecommerce.pem into ~/.ssh/Ecommerce.pem.
- Docker not installed initially on Ubuntu: Installed docker.io and docker-compose-v2 via apt and added ubuntu to the docker group (newgrp docker) so docker works without sudo.
- Missing SSL certificate startup risk: Kept Nginx on port 80 without port 443 or missing cert.pem/key.pem mounts so the containers started cleanly and passed curl -i http://localhost.
- Avoiding manual edits and chained cd: Wrote files non-interactively using cat <<'EOF' and kept cd ~/shortener-devops-deploy on its own line for clearer step-by-step learning.
