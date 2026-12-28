# 既知の制限

> 非公式の独立した移植です。Cursor、Kiro、上流の作者とは無関係です。英語版: [docs/known-limitations.md](../known-limitations.md)

各項目は次のいずれかです。**未検証**(コードや設定はあるが実環境で未実行)、**未対応**(意図的に除外)、**制約**(プラットフォームや出力についての事実)。

## 未検証

- **実際の Kiro Crew チャットでの委譲。** `pstack-poteto-agent` への `spawn_run`、ヘルパー同時 3 の上限、`isolate: "worktree"`、Conductor の起動文が `pstack-worker-contract` を指すこと。インストール前の `spawn_run` はエージェント未登録で拒否されただけで、それ以上は分かっていません。
- **`gh` と `cron_add` / `monitor_start` による PR の監視。**
- **実際の Kiro Crew(`~/.kiro`)へのインストール。** 一時ディレクトリと偽の `kirocrew` のみ。`kirocrew agent validate` は 2 つのエージェントで通っています。
- **GitHub Actions。** GitHub 上で `ci.yml`(push と手動)と `upstream-watch.yml`(手動)は成功しました。`sync.yml` の初回手動実行は PR 作成前のアーティファクト収集で失敗し、修正待ちです。未確認: sync の成功実行、 アーティファクト用スクリプトの GNU 固有フラグ、`GITHUB_TOKEN` で作った PR が CI を起動するか(起動しない想定。`sync/*` では手動で CI を実行)、[repo-settings.md](../repo-settings.md) のルールセットと environment の設定。
- **Node 20。** 使えたのは Node v26 のみ。
- **opt-in の description 接頭辞。** Crew に `disable-model-invocation` 相当がなく、接頭辞だけでは Crew の自動選択を止められない可能性があります。
- **プロジェクト配置。** `.kiro/skills/`(検証系スキル)と `.kiro/steering/`(`no-prose`)は Kiro の配置を推測したものです。
- **更新中にファイルが変わったときの Crew の挙動。**

## 未対応

- **`show-me-your-work` と `setup-pstack`** は移植していません。`show-me-your-work` を使っていたプレイブックとスキルは、通常のログファイルを使うよう案内します。
- **役割別のモデル指定。** ヘルパーは既定モデルを使い、別系統のモデルは利用者が指名した場合のみです。
- **Cursor のクラウドエージェント、Automations、Cursor 組み込みスキル**(deslop、control-ui、control-cli、create-skill)、`/loop`、Custom Modes。除去するか「利用不可」の注記に書き換えました。
- **上流のスクリプト**(`watch-pr`、`worktree-audit.sh`、`bootstrap.ts`)。代わりに `gh` と `git` を使います。
- **Windows。**
- **署名付きリリース。** `release.json` は同じツリーのロックで信頼する方式で、署名はありません。

## 制約

- **Crew のバージョン。** 確認したのは Crew 0.17.0 のみで、`min_crew_version` もそれに設定しています。
- **push。** 開発に使った Crew のサンドボックスから GitHub へは push できません。メンテナがローカルの端末から push します。
- **`typescript-best-practices`** は、Crew に確認済みの同等機能がないため、上流の `paths:` 自動起動キーを落とします。
- **denylist の抜け。** `Task` と `readonly` は、部分一致だと通常の文にも当たるため denylist に入れていません。全プレイブックを人が読んで Cursor 由来の表現を探す作業は未実施です。
- **Crew のプラットフォーム事実**([スパイク](../research/kiro-crew-spike.md)、Crew 0.17.0): 未知の frontmatter キーは無視される。スキル索引の description は 300 文字で切られる。`session_create` はエージェントに公開されないため `spawn_run` のみ使う。Crew は `skills/auto/` 以外のスキルをアーカイブしない。
