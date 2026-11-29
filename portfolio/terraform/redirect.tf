# Custom Domain はホスト名が完全に一致する要求にしか働かず、www への要求は Worker に届かないため、リダイレクトのルールで公開するホスト名へ移す
# https://github.com/cloudflare/cloudflare-docs/blob/6486a835f361cdca5c5a013ee9b9eb92e0ee74a2/src/content/docs/workers/configuration/routing/custom-domains.mdx?plain=1#L177-L189
locals {
  www_hostname = "www.${var.hostname}"
}

# リダイレクトのルールを当てるためのレコード。プロキシするので、要求はこのアドレス（オリジンがないときに使う予約済みのアドレス）には届かない
resource "cloudflare_dns_record" "www" {
  zone_id = var.cloudflare_zone_id
  name    = local.www_hostname
  type    = "AAAA"
  content = "100::"
  proxied = true
  ttl     = 1 # 1 は自動。proxied のレコードは自動から変えられない https://developers.cloudflare.com/dns/manage-dns-records/reference/ttl/#proxied-records
  # 手作業のレコードと見分けるための目印。Free プランでは tags を使えないため comment に書き、100 文字に収める
  # https://developers.cloudflare.com/dns/manage-dns-records/reference/record-attributes/#availability
  comment = "portfolio の www のリダイレクト用。portfolio/terraform で管理しているので手で変えない"
}

# ゾーンの http_request_dynamic_redirect のルールセットは 1 つしかないため、このゾーンにリダイレクトを足すときは、ここの rules に足す
# https://github.com/cloudflare/cloudflare-docs/blob/98e2a2e8476c7dab6e790697f1668410e375b41a/src/content/docs/rules/url-forwarding/single-redirects/create-api.mdx?plain=1#L111
resource "cloudflare_ruleset" "redirects" {
  zone_id = var.cloudflare_zone_id
  name    = "redirects"
  kind    = "zone"
  phase   = "http_request_dynamic_redirect"

  rules = [
    {
      ref         = "www_to_root"
      description = "www から公開するホスト名へ移す"
      expression  = "(http.host eq \"${local.www_hostname}\")"
      action      = "redirect"
      action_parameters = {
        from_value = {
          status_code = 301
          target_url = {
            expression = "concat(\"https://${var.hostname}\", http.request.uri.path)"
          }
          preserve_query_string = true
        }
      }
    },
  ]
}
