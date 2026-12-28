# Custom Domain はホスト名が完全に一致する要求にしか働かず、www への要求は Worker に届かないため、リダイレクトのルールで公開するホスト名へ移す
# https://github.com/cloudflare/cloudflare-docs/blob/6486a835f361cdca5c5a013ee9b9eb92e0ee74a2/src/content/docs/workers/configuration/routing/custom-domains.mdx?plain=1#L177-L189
locals {
  www_hostname = "www.${local.worker.hostname}"
}

# リダイレクトのルールを当てるためのレコード。プロキシするので、要求はこのアドレス（オリジンがないときに使う予約済みのアドレス）には届かない
# A にするのは、IPv6 互換（既定でオン）で Cloudflare が AAAA も足すとドキュメントにあり、IPv4 と IPv6 の両方から届くため。AAAA だけのときに IPv4 から届くかは、ドキュメントに見つけられなかった
# https://github.com/cloudflare/cloudflare-docs/blob/98e2a2e8476c7dab6e790697f1668410e375b41a/src/content/docs/network/ipv6-compatibility.mdx?plain=1#L16
resource "cloudflare_dns_record" "www" {
  zone_id = var.cloudflare_zone_id
  name    = local.www_hostname
  type    = "A"
  content = "192.0.2.0"
  proxied = true
  ttl     = 1 # 1 は自動。proxied のレコードは自動から変えられない https://developers.cloudflare.com/dns/manage-dns-records/reference/ttl/#proxied-records
  # 手作業のレコードと見分けるための目印。Free プランでは tags を使えないため comment に書き、100 文字に収める
  # https://developers.cloudflare.com/dns/manage-dns-records/reference/record-attributes/#availability
  comment = "portfolio の www のリダイレクト用。infra/portfolio で管理しているので手で変えない"
}

# ゾーンの http_request_dynamic_redirect のルールセットは 1 つしかないため、このゾーンにリダイレクトを足すときは、ここの rules に足す
# https://github.com/cloudflare/cloudflare-docs/blob/98e2a2e8476c7dab6e790697f1668410e375b41a/src/content/docs/rules/url-forwarding/single-redirects/create-api.mdx?plain=1#L111
resource "cloudflare_ruleset" "redirects" {
  # ゾーンにすでにあったルールセットを terraform import で取り込んで使うため、その名前に合わせる。名前を変えると作り直しになる
  # https://github.com/cloudflare/terraform-provider-cloudflare/blob/v5.29.0/internal/services/ruleset/schema.go#L84-L90
  name    = "default"
  zone_id = var.cloudflare_zone_id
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
            expression = "concat(\"https://${local.worker.hostname}\", http.request.uri.path)"
          }
          preserve_query_string = true
        }
      }
    },
  ]
}
