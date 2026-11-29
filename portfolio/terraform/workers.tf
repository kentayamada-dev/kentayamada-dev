# コードはデプロイのワークフローが wrangler でアップロードするため、Terraform は Worker のコードを持たず、入れ物と公開するドメインを作る
# https://github.com/cloudflare/cloudflare-docs/blob/6486a835f361cdca5c5a013ee9b9eb92e0ee74a2/src/content/docs/workers/platform/infrastructure-as-code.mdx?plain=1#L76
# name を変えるときは、portfolio/wrangler.jsonc の name も合わせる
resource "cloudflare_worker" "portfolio" {
  account_id = var.cloudflare_account_id
  name       = "portfolio"

  lifecycle {
    # workers.dev・プレビューの URL と observability は、wrangler がデプロイのたびに portfolio/wrangler.jsonc の値にするため、Terraform では変えない
    # https://github.com/cloudflare/workers-sdk/blob/4dff55a55a5d801c2cd5cd5321eb3272092ccdb7/packages/deploy-helpers/src/triggers/deploy.ts#L1114-L1131 https://github.com/cloudflare/workers-sdk/blob/4dff55a55a5d801c2cd5cd5321eb3272092ccdb7/packages/deploy-helpers/src/deploy/deploy.ts#L590-L598
    ignore_changes = [observability, subdomain]
    # 消すと、デプロイしたコードもなくなってサイトが止まるため、削除と作り直しを止める。消すときは、先にこの行を外す
    prevent_destroy = true
  }
}

resource "cloudflare_workers_custom_domain" "portfolio" {
  account_id = var.cloudflare_account_id
  zone_id    = var.cloudflare_zone_id
  hostname   = var.hostname
  service    = cloudflare_worker.portfolio.name

  # hostname・service・zone_id を変えると、消してから作り直すことになり、そのあいだサイトに届かなくなるため、止める。変えるときは、先に prevent_destroy を外す
  # https://github.com/cloudflare/terraform-provider-cloudflare/blob/v5.29.0/internal/services/workers_custom_domain/schema.go#L39-L75
  lifecycle {
    prevent_destroy = true
  }
}
