variable "resource_group_name" {
  description = "Resource group for GeoDiscover VM deployment"
  type        = string
}

variable "location" {
  description = "Azure region for GeoDiscover resources"
  type        = string
}

variable "project_name" {
  description = "Project name used for resource naming"
  type        = string
  default     = "geodiscover"
}

variable "environment" {
  description = "Deployment environment"
  type        = string
  default     = "dev"
}

variable "vnet_address_space" {
  description = "Address space for the virtual network"
  type        = list(string)
  default     = ["10.0.0.0/16"]
}

variable "subnet_address_prefixes" {
  description = "Address prefixes for the application subnet"
  type        = list(string)
  default     = ["10.0.1.0/24"]
}

variable "dns_label" {
  description = "Unique DNS label for the public IP"
  type        = string
}