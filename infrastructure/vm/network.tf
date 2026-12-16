resource "azurerm_virtual_network" "geo" {
  name                = "${var.project_name}-vnet"
  location            = azurerm_resource_group.geo.location
  resource_group_name = azurerm_resource_group.geo.name
  address_space       = var.vnet_address_space

  tags = azurerm_resource_group.geo.tags
}

resource "azurerm_subnet" "app" {
  name                 = "${var.project_name}-app-subnet"
  resource_group_name  = azurerm_resource_group.geo.name
  virtual_network_name = azurerm_virtual_network.geo.name
  address_prefixes     = var.subnet_address_prefixes
}