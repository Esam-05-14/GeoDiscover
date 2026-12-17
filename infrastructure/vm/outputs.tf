output "resource_group_name" {
  description = "Created resource group name"
  value       = azurerm_resource_group.geo.name
}

output "resource_group_id" {
  description = "Azure resource group ID"
  value       = azurerm_resource_group.geo.id
}

output "location" {
  description = "Deployment region"
  value       = azurerm_resource_group.geo.location
}

output "vnet_name" {
  description = "Name of the virtual network"
  value       = azurerm_virtual_network.geo.name
}

output "vnet_id" {
  description = "Resource ID of the virtual network"
  value       = azurerm_virtual_network.geo.id
}

output "subnet_id" {
  description = "Resource ID of the application subnet"
  value       = azurerm_subnet.app.id
}

output "public_ip_address" {
  description = "Public IPv4 address of GeoDiscover"
  value       = azurerm_public_ip.geo.ip_address
}

output "public_dns_name" {
  description = "Public DNS hostname of GeoDiscover"
  value       = azurerm_public_ip.geo.fqdn
}

output "private_ip_address" {
  description = "Private IP address of the VM interface"
  value       = azurerm_network_interface.geo.private_ip_address
}

output "network_interface_id" {
  description = "ID of the VM network interface"
  value       = azurerm_network_interface.geo.id
}

output "vm_name" {
  description = "Name of the GeoDiscover virtual machine"
  value       = azurerm_linux_virtual_machine.geo.name
}

output "vm_id" {
  description = "Azure resource ID of the virtual machine"
  value       = azurerm_linux_virtual_machine.geo.id
}

output "vm_size" {
  description = "Selected virtual machine size"
  value       = azurerm_linux_virtual_machine.geo.size
}

output "application_url" {
  description = "Expected application URL after deployment"
  value       = "https://${azurerm_public_ip.geo.fqdn}"
}