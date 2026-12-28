variable "cloudflare_account_id" {
  description = "Cloudflare のアカウント ID。ダッシュボードでドメインを開いた概要ページにある"
  type        = string

  validation {
    condition     = can(regex("^[0-9a-f]{32}$", var.cloudflare_account_id))
    error_message = "アカウント ID（32 文字の 16 進数）を指定してください。"
  }
}

variable "cloudflare_zone_id" {
  description = "画像を配信するホスト名があるゾーンの ID。ダッシュボードでドメインを開いた概要ページにある"
  type        = string

  validation {
    condition     = can(regex("^[0-9a-f]{32}$", var.cloudflare_zone_id))
    error_message = "ゾーン ID（32 文字の 16 進数）を指定してください。"
  }
}
