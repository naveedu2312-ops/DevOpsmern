variable "aws_region" {
  description = "AWS region of the existing EC2 instance"
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Name prefix for AWS resources"
  type        = string
  default     = "nexus-taskflow"
}

variable "server_public_ip" {
  description = "Public IP of the existing EC2 instance that runs the K3s server"
  type        = string
  default     = "98.94.87.70"
}

variable "key_name" {
  description = "Existing EC2 key pair name (used for worker nodes)"
  type        = string
  default     = "Devopsfinal"
}

variable "worker_count" {
  description = "Number of extra K3s worker instances to create. Each m7i-flex.large is roughly 70 USD/month of credits."
  type        = number
  default     = 0

  validation {
    condition     = var.worker_count >= 0 && var.worker_count <= 2
    error_message = "worker_count must be between 0 and 2."
  }
}

variable "worker_instance_type" {
  description = "Instance type for worker nodes"
  type        = string
  default     = "m7i-flex.large"
}

variable "worker_volume_size" {
  description = "Root volume size (GB) for worker nodes"
  type        = number
  default     = 20
}

variable "allowed_ssh_cidr" {
  description = "CIDR allowed to SSH (GitHub-hosted runners use changing IPs; key-only auth)"
  type        = string
  default     = "0.0.0.0/0"
}

variable "allowed_monitoring_cidr" {
  description = "CIDR allowed to reach the Prometheus UI"
  type        = string
  default     = "0.0.0.0/0"
}
