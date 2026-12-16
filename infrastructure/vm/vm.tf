resource "azurerm_linux_virtual_machine" "geo" {
  name                = "${var.project_name}-vm"
  resource_group_name = azurerm_resource_group.geo.name
  location            = azurerm_resource_group.geo.location

  size           = var.vm_size
  admin_username = var.admin_username

  disable_password_authentication = true

  network_interface_ids = [
    azurerm_network_interface.geo.id
  ]

  admin_ssh_key {
    username   = var.admin_username
    public_key = trimspace(file(pathexpand(var.ssh_public_key_path)))
  }

  os_disk {
    caching              = "ReadWrite"
    storage_account_type = "StandardSSD_LRS"
    disk_size_gb         = 32
  }

  source_image_reference {
    publisher = "Canonical"
    offer     = "ubuntu-24_04-lts"
    sku       = "server"
    version   = "latest"
  }

  custom_data = filebase64("${path.module}/cloud-init.yaml")

  depends_on = [
    azurerm_network_interface_security_group_association.geo
  ]

  tags = azurerm_resource_group.geo.tags
}