resource "azurerm_resource_group" "geo" {
  name     = var.resource_group_name
  location = var.location

  tags = {
    project     = var.project_name
    environment = var.environment
    managed_by  = "opentofu"
    course      = "cloud-computing"
  }
}