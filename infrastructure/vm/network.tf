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

resource "azurerm_public_ip" "geo" {
  name                = "${var.project_name}-public-ip"
  location            = azurerm_resource_group.geo.location
  resource_group_name = azurerm_resource_group.geo.name

  allocation_method = "Static"
  sku               = "Standard"

  domain_name_label = var.dns_label

  tags = azurerm_resource_group.geo.tags
}

resource "azurerm_network_interface" "geo" {
  name                = "${var.project_name}-nic"
  location            = azurerm_resource_group.geo.location
  resource_group_name = azurerm_resource_group.geo.name

  ip_configuration {
    name                          = "internal"
    subnet_id                     = azurerm_subnet.app.id
    private_ip_address_allocation = "Dynamic"
    public_ip_address_id          = azurerm_public_ip.geo.id
  }

  tags = azurerm_resource_group.geo.tags
}