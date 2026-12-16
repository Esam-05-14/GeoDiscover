resource "azurerm_network_security_group" "geo" {
  name                = "${var.project_name}-nsg"
  location            = azurerm_resource_group.geo.location
  resource_group_name = azurerm_resource_group.geo.name

  security_rule {
    name                       = "Allow-HTTP"
    priority                   = 100
    direction                  = "Inbound"
    access                     = "Allow"
    protocol                   = "Tcp"
    source_port_range          = "*"
    destination_port_range     = "80"
    source_address_prefix      = "Internet"
    destination_address_prefix = "*"
  }

  security_rule {
    name                       = "Allow-HTTPS"
    priority                   = 110
    direction                  = "Inbound"
    access                     = "Allow"
    protocol                   = "Tcp"
    source_port_range          = "*"
    destination_port_range     = "443"
    source_address_prefix      = "Internet"
    destination_address_prefix = "*"
  }

  tags = azurerm_resource_group.geo.tags
}

resource "azurerm_network_interface_security_group_association" "geo" {
  network_interface_id      = azurerm_network_interface.geo.id
  network_security_group_id = azurerm_network_security_group.geo.id
}