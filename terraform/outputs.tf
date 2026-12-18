output "instance_id" {
  description = "EC2 instance ID"
  value       = aws_instance.nexus_server.id
}

output "public_ip" {
  description = "Public IP address of the Nexus TaskFlow server"
  value       = aws_instance.nexus_server.public_ip
}

output "public_dns" {
  description = "Public DNS name of the Nexus TaskFlow server"
  value       = aws_instance.nexus_server.public_dns
}
