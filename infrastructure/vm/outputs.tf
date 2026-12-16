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