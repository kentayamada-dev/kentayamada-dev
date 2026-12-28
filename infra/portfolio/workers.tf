locals {
  worker = jsondecode(file("${path.module}/../../portfolio/worker.json"))
}

# コードはデプロイのワークフローが cf でアップロードするため、Terraform は Worker のコードを持たず、入れ物と公開するドメインを作る
# https://github.com/cloudflare/cloudflare-docs/blob/6486a835f361cdca5c5a013ee9b9eb92e0ee74a2/src/content/docs/workers/platform/infrastructure-as-code.mdx?plain=1#L76
resource "cloudflare_worker" "portfolio" {
  account_id = var.cloudflare_account_id
  name       = local.worker.name

  lifecycle {
    # workers.dev・プレビューの URL と observability は、cf がデプロイのたびに portfolio/cloudflare.config.ts の値にするため、Terraform では変えない
    # https://github.com/cloudflare/workers-sdk/blob/%40cloudflare/deploy-helpers%400.37.1/packages/deploy-helpers/src/triggers/deploy.ts#L1095-L1128 https://github.com/cloudflare/workers-sdk/blob/%40cloudflare/deploy-helpers%400.37.1/packages/deploy-helpers/src/deploy/deploy.ts#L662-L670
    ignore_changes = [observability, subdomain]
    # 消すと、デプロイしたコードもなくなってサイトが止まるため、削除と作り直しを止める。消すときは、先にこの行を外す
    prevent_destroy = true
  }
}

resource "cloudflare_workers_custom_domain" "portfolio" {
  account_id = var.cloudflare_account_id
  zone_id    = var.cloudflare_zone_id
  hostname   = local.worker.hostname
  service    = cloudflare_worker.portfolio.name

  # hostname・service・zone_id を変えると、消してから作り直すことになり、そのあいだサイトに届かなくなるため、止める。変えるときは、先に prevent_destroy を外す
  # https://github.com/cloudflare/terraform-provider-cloudflare/blob/v5.29.0/internal/services/workers_custom_domain/schema.go#L39-L75
  lifecycle {
    prevent_destroy = true

    precondition {
      condition     = can(regex("^[a-z0-9-]+(\\.[a-z0-9-]+)+$", local.worker.hostname)) && !startswith(local.worker.hostname, "www.")
      error_message = "portfolio/worker.json の hostname には、https:// や www. や末尾の / を付けず、ホスト名だけ（例: example.com）を書いてください。www.<このホスト名> から、このホスト名へリダイレクトします。"
    }
  }
}
