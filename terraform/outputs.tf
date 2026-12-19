output "server_instance_id" {
  description = "Existing K3s server instance ID"
  value       = data.aws_instance.server.id
}

output "server_public_ip" {
  description = "Public IP of the K3s server"
  value       = data.aws_instance.server.public_ip
}

output "server_private_ip" {
  description = "Private IP of the K3s server (workers join on this)"
  value       = data.aws_instance.server.private_ip
}

output "workers" {
  description = "K3s worker nodes by role"
  value = {
    for role, w in aws_instance.worker : role => {
      id         = w.id
      public_ip  = w.public_ip
      private_ip = w.private_ip
    }
  }
}

output "security_group_id" {
  description = "Cluster security group"
  value       = aws_security_group.k3s.id
}

output "app_url" {
  description = "Frontend URL"
  value       = "http://${data.aws_instance.server.public_ip}:30080"
}

output "grafana_url" {
  description = "Grafana URL"
  value       = "http://${data.aws_instance.server.public_ip}:30030"
}

output "prometheus_url" {
  description = "Prometheus URL"
  value       = "http://${data.aws_instance.server.public_ip}:30090"
}
