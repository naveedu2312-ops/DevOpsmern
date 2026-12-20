terraform {
  required_version = ">= 1.10.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # Remote state in S3 with native lockfile locking. Bucket/key/region are
  # supplied at `terraform init -backend-config=...` time by the pipeline.
  backend "s3" {}
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project   = var.project_name
      ManagedBy = "terraform"
    }
  }
}

# ---------------------------------------------------------------------------
# Existing K3s server: looked up (read-only), never created or replaced.
# ---------------------------------------------------------------------------
data "aws_instance" "server" {
  filter {
    name   = "tag:Name"
    values = [var.server_name]
  }

  filter {
    name   = "instance-state-name"
    values = ["running"]
  }
}

data "aws_subnet" "server" {
  id = data.aws_instance.server.subnet_id
}

# ---------------------------------------------------------------------------
# Security group for the cluster: public app/monitoring NodePorts, SSH for
# Ansible, and unrestricted traffic between cluster members (K3s, flannel).
# ---------------------------------------------------------------------------
resource "aws_security_group" "k3s" {
  name        = "${var.project_name}-k3s"
  description = "Nexus TaskFlow K3s cluster"
  vpc_id      = data.aws_subnet.server.vpc_id

  ingress {
    description = "SSH (key-only auth) for Ansible from GitHub Actions"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = [var.allowed_ssh_cidr]
  }

  ingress {
    description = "Frontend NodePort"
    from_port   = 30080
    to_port     = 30080
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "Grafana NodePort"
    from_port   = 30030
    to_port     = 30030
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "Prometheus NodePort"
    from_port   = 30090
    to_port     = 30090
    protocol    = "tcp"
    cidr_blocks = [var.allowed_monitoring_cidr]
  }

  ingress {
    description = "All traffic between cluster nodes"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    self        = true
  }

  egress {
    description = "All outbound"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${var.project_name}-k3s"
  }
}

# Fixed public address for the server: survives stop/start, so the app and
# Grafana URLs never change between demos.
resource "aws_eip" "server" {
  domain   = "vpc"
  instance = data.aws_instance.server.id

  tags = {
    Name = "${var.project_name}-server"
  }
}

# Adds the cluster SG to the existing instance's primary network interface,
# alongside whatever security groups it already has.
resource "aws_network_interface_sg_attachment" "server" {
  security_group_id    = aws_security_group.k3s.id
  network_interface_id = data.aws_instance.server.network_interface_id
}

# ---------------------------------------------------------------------------
# K3s worker nodes - one per service role (default: app + monitoring).
# Each instance costs money; set worker_roles = [] to run everything on the server.
# ---------------------------------------------------------------------------
data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"] # Canonical

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*"]
  }
}

resource "aws_instance" "worker" {
  for_each = toset(var.worker_roles)

  ami                         = data.aws_ami.ubuntu.id
  instance_type               = var.worker_instance_type
  key_name                    = data.aws_instance.server.key_name
  subnet_id                   = data.aws_instance.server.subnet_id
  vpc_security_group_ids      = [aws_security_group.k3s.id]
  associate_public_ip_address = true

  metadata_options {
    http_tokens = "required"
  }

  root_block_device {
    volume_size = var.worker_volume_size
    volume_type = "gp3"
    encrypted   = true
  }

  tags = {
    Name = "${var.project_name}-worker-${each.key}"
    Role = each.key
  }
}
