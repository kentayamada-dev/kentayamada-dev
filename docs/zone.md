## zone

## 概要

[`infra/zone/`](../infra/zone/) では、Cloudflare のゾーン全体に効く設定を Terraform で管理する。
特定のアプリだけに効く設定は、そのアプリの Terraform に書く。

- [`zone_settings.tf`](../infra/zone/zone_settings.tf): HTTPS の設定
- [`security_txt.tf`](../infra/zone/security_txt.tf): 脆弱性の報告先を知らせる `security.txt`

どちらも、ゾーンにあるすべてのホスト名に効く。

## Terraform を実行する

Terraform は、infra の Dev Container 内で、[`infra/zone/`](../infra/zone/) に移ってから実行する。 認証情報と state のバケットを用意する手順は、[infra](infra.md) にある。

backend のエンドポイントと変数の値は、アカウントを特定できるため、git で管理しないファイルに書く。

1. [`backend.tfbackend.example`](../infra/zone/backend.tfbackend.example) を `backend.tfbackend` にコピーし、アカウント ID を書き換える
2. [`terraform.tfvars.example`](../infra/zone/terraform.tfvars.example) を `terraform.tfvars` にコピーし、値を書き換える。値の意味は [`variables.tf`](../infra/zone/variables.tf) にある
3. 次のコマンドで初期化してから、`terraform plan` で変更を確認する

   ```bash
   terraform init -backend-config=../r2.tfbackend -backend-config=backend.tfbackend
   ```

4. 意図した変更だけなら、`terraform apply` で反映する

初めて apply するときは、ゾーンにある HTTPS の設定を取り込んでから、コードの値に合わせる。
値が違う設定は、plan に変更として出る。
ダッシュボードで値を変えても、次に apply すると、コードの値に戻る。

## security.txt の期限を延ばす

`security.txt` には期限がある。
期限が近づくと、[定期検査](../.github/workflows/security-txt.yml) が issue で知らせるので、次の手順で延ばす。

1. [`security_txt.tf`](../infra/zone/security_txt.tf) の `expires` を、今から 1 年以内の日時へ延ばす
2. 変更を main にマージする
3. 「Terraform を実行する」の手順で、`terraform apply` を実行する
4. 定期検査を Actions の画面から手動で動かし、issue が閉じることを確認する
