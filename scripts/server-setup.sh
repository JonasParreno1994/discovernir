#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu 24.04 DigitalOcean Droplet, run as root:
#   bash scripts/server-setup.sh
# Installs Docker Engine with Compose, adds swap, opens SSH/HTTP/HTTPS in the
# firewall and creates a "deploy" user that can run Docker.
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
    echo "Run this as root (sudo bash scripts/server-setup.sh)." >&2
    exit 1
fi

export DEBIAN_FRONTEND=noninteractive

echo "==> Installing Docker Engine and the Compose plugin"
apt-get update
apt-get install -y ca-certificates curl git ufw openssl
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
# shellcheck disable=SC1091
codename="$(. /etc/os-release && echo "$VERSION_CODENAME")"
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $codename stable" \
    > /etc/apt/sources.list.d/docker.list
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker

echo "==> Adding 2 GB of swap (building the frontend needs more memory than small Droplets have)"
if ! swapon --show=NAME --noheadings | grep -qx /swapfile; then
    fallocate -l 2G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile
    swapon /swapfile
    grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "==> Firewall: SSH, HTTP and HTTPS only"
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

echo "==> Creating the deploy user"
if ! id deploy > /dev/null 2>&1; then
    adduser --disabled-password --gecos "" deploy
fi
usermod -aG docker deploy
if [ -f /root/.ssh/authorized_keys ] && [ ! -f /home/deploy/.ssh/authorized_keys ]; then
    install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
    install -m 600 -o deploy -g deploy /root/.ssh/authorized_keys /home/deploy/.ssh/authorized_keys
fi

docker --version
docker compose version
echo "Done. Log in as deploy (ssh deploy@<droplet-ip>) for the next steps."
