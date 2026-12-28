locals {
  hostname = jsondecode(file("${path.module}/../../weather/domain.json")).hostname

  # jsondecode はコメントのある JSON を読めないため、// で始まる行を除いてから渡す
  wrangler_config = jsondecode(replace(file("${path.module}/../../weather/wrangler.jsonc"), "/(?m)^\\s*//.*$/", ""))
}

# コードはデプロイのワークフローが wrangler でアップロードするため、Terraform は Worker のコードを持たず、入れ物と公開するドメインを作る
# https://github.com/cloudflare/cloudflare-docs/blob/6486a835f361cdca5c5a013ee9b9eb92e0ee74a2/src/content/docs/workers/platform/infrastructure-as-code.mdx?plain=1#L76
resource "cloudflare_worker" "weather" {
  account_id = var.cloudflare_account_id
  name       = local.wrangler_config.name

  lifecycle {
    # workers.dev・プレビューの URL と observability は、wrangler がデプロイのたびに weather/wrangler.jsonc の値にするため、Terraform では変えない
    # https://github.com/cloudflare/workers-sdk/blob/4dff55a55a5d801c2cd5cd5321eb3272092ccdb7/packages/deploy-helpers/src/triggers/deploy.ts#L1114-L1131 https://github.com/cloudflare/workers-sdk/blob/4dff55a55a5d801c2cd5cd5321eb3272092ccdb7/packages/deploy-helpers/src/deploy/deploy.ts#L590-L598
    ignore_changes = [observability, subdomain]
    # 消すと、デプロイしたコードもなくなって画像を配信できなくなるため、削除と作り直しを止める。消すときは、先にこの行を外す
    prevent_destroy = true
  }
}

resource "cloudflare_workers_custom_domain" "weather" {
  account_id = var.cloudflare_account_id
  zone_id    = var.cloudflare_zone_id
  hostname   = local.hostname
  service    = cloudflare_worker.weather.name

  # hostname・service・zone_id を変えると、消してから作り直すことになり、そのあいだ画像に届かなくなるため、止める。変えるときは、先に prevent_destroy を外す
  # https://github.com/cloudflare/terraform-provider-cloudflare/blob/v5.29.0/internal/services/workers_custom_domain/schema.go#L39-L75
  lifecycle {
    prevent_destroy = true

    precondition {
      condition     = can(regex("^[a-z0-9-]+(\\.[a-z0-9-]+)+$", local.hostname))
      error_message = "weather/domain.json の hostname には、https:// や末尾の / を付けず、ホスト名だけ（例: weather.example.com）を書いてください。"
    }
  }
}
