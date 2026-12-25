# ゾーン全体の設定のため、公開するホスト名だけでなく、同じゾーンのほかのホスト名にも効く。変えるときは、ほかのホスト名が使えなくならないかも確認する
locals {
  # キーは、Cloudflare の API の設定の名前。ここから消しても、ゾーンの設定は消したときの値のまま残る
  # https://github.com/cloudflare/terraform-provider-cloudflare/blob/v5.30.0/docs/resources/zone_setting.md?plain=1#L122
  zone_settings = {
    always_use_https = "on"
    min_tls_version  = "1.2"
    ssl              = "strict"

    # include_subdomains か preload を true にすると、HTTPS で開けないサブドメインに、ブラウザから届かなくなる
    # https://developers.cloudflare.com/ssl/edge-certificates/additional-options/http-strict-transport-security/#configuration-settings
    security_header = {
      strict_transport_security = {
        enabled            = true
        include_subdomains = false
        max_age            = 15552000 # 180 日（秒）
        nosniff            = true
        preload            = false
      }
    }
  }
}

# 設定はどれも初めからゾーンにあり、取り込まずに作ると、plan に今の値との違いが出ないまま上書きするため
# https://github.com/cloudflare/terraform-provider-cloudflare/blob/v5.30.0/internal/services/zone_setting/resource.go#L58-L98
import {
  for_each = local.zone_settings
  to       = cloudflare_zone_setting.zone[each.key]
  id       = "${var.cloudflare_zone_id}/${each.key}"
}

resource "cloudflare_zone_setting" "zone" {
  for_each = local.zone_settings

  zone_id    = var.cloudflare_zone_id
  setting_id = each.key
  value      = each.value
}
