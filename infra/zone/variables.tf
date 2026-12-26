# 別のドメインのゾーンに変えるときは、.github/workflows/security-txt.yml の url も合わせる
variable "cloudflare_zone_id" {
  description = "設定を管理するゾーンの ID。ダッシュボードでドメインを開いた概要ページにある"
  type        = string

  validation {
    condition     = can(regex("^[0-9a-f]{32}$", var.cloudflare_zone_id))
    error_message = "ゾーン ID（32 文字の 16 進数）を指定してください。"
  }
}

variable "x" {
      type = string
}
