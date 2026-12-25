locals {
  repository_url = "https://github.com/kentayamada-dev/kentayamada-dev"
}

# Cloudflare が /.well-known/security.txt で配信する、脆弱性の報告先
resource "cloudflare_security_txt" "zone" {
  zone_id             = var.cloudflare_zone_id
  enabled             = true
  preferred_languages = "ja, en"
  unknown_argument    = true

  # SECURITY.md の報告先を変えるときは contact も、SECURITY.md を移すときは policy も合わせる
  contact = ["${local.repository_url}/security/advisories/new"]
  policy  = ["${local.repository_url}/blob/main/SECURITY.md"]

  # 過ぎると、報告先が古いものとして扱われるため、その前に延ばす。延ばす先は、1 年以内が勧められている
  # https://developers.cloudflare.com/security-center/infrastructure/security-file/#file-fields
  expires = "2027-12-01T00:00:00Z"
}
