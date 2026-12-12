locals {
  repository_url = "https://github.com/kentayamada-dev/kentayamada-dev"
}

# /.well-known/security.txt（RFC 9116）は、サイトではなく Cloudflare が返す。enabled を false にすると、要求はサイトの Worker に届く
# https://github.com/cloudflare/cloudflare-docs/blob/20c06b14484f244cb563ce8a4dcff52f549c95da/src/content/docs/security-center/infrastructure/security-file.mdx?plain=1#L15
resource "cloudflare_security_txt" "portfolio" {
  zone_id = var.cloudflare_zone_id
  enabled = true
  # 報告の受け方を変えるときは、SECURITY.md の手順も合わせる
  contact             = ["${local.repository_url}/security"]
  policy              = ["${local.repository_url}/security/policy"]
  canonical           = ["https://${var.hostname}/.well-known/security.txt"]
  preferred_languages = "ja, en"
  # RFC 9116 は、古い情報を残さないよう、1 年より先にしないことを勧めている。延ばすときも、1 年以内の先の日時にする
  # https://www.rfc-editor.org/rfc/rfc9116#section-2.5.5
  expires = "2027-12-01T00:00:00Z"
}
