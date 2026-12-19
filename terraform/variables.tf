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

variable "worker_roles" {
  description = "One K3s worker instance is created per role. Allowed roles: app, monitoring, data."
  type        = list(string)
  default     = ["app", "monitoring"]

  validation {
    condition     = length(var.worker_roles) <= 3 && alltrue([for r in var.worker_roles : contains(["app", "monitoring", "data"], r)])
    error_message = "worker_roles may contain at most app, monitoring and data."
  }
}

variable "worker_instance_type" {
  description = "Instance type for worker nodes (t3.small is about 20 USD/month each incl. disk and public IP)"
  type        = string
  default     = "t3.small"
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
