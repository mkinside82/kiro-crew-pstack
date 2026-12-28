# 既知の制限

> 非公式の独立した移植です。Cursor、Kiro、上流の作者とは無関係です。英語版: [docs/known-limitations.md](../known-limitations.md)

各項目は次のいずれかです。**未実装**(計画のみでコードなし)、**未検証**(コードや設定はあるが実環境で未実行)、**制約**(プラットフォーム側の事実)。

## 未実装

- **Poteto Mode 本体。** `poteto-mode` スキル(上流 25 ファイル)、プレイブック、worker 契約は生成されません。`poteto-help`、`figure-it-out`、`automate-me`、`swarm`、`arena`、`interrogate`、`how`、`recall`、`ketchup`、`no-comments`、検証系 4 種、`reflect`、`no-prose`、`show-me-your-work`、`setup-pstack` も同様です。現在生成されるのは C1 クラスの 38 スキルだけです。
- **移植側エージェント。** 上流の `agents/` と `pstack-*.json` は生成されず、エージェントのテンプレートもありません。
- **compose と override の処理。** `rules/compose.json` や `rules/overrides.json` に項目があると同期が停止します。
- **実行時テキスト**(`adapter/append/runtime.md`、worker 契約の分割、`pstack-user-rules`、`pstack-doctor` の注記)。
- **ルート `NOTICE.md` と `LICENSE-upstream-pstack` の生成**(同期エンジンによる)。エンジンが作るのは `generated/licenses/` だけです。
- **`tools/generate.mjs`。** CI が参照していますが存在しません。
- **Windows 対応。**
- **スキルの挙動評価。**
- **リリース手順。** `release.yml` は骨組みのみで、リリースは存在しません。

## 未検証

- **実際の Kiro Crew(`~/.kiro`)へのインストール。** 一時ディレクトリと偽の `kirocrew` のみ使用。
- **インストール済み `pstack-*` エージェントをチャットで選べるか。**
- **Node 20。** 使ったのは Node v26 のみ。
- **GitHub Actions。** GitHub 上で未実行。ワークフローは存在しない `tools/sync.mjs` と `tools/generate.mjs` を呼びます(エンジンは `tools/sync/index.mjs`、更新は `--update <sha>`)。`ci.yml` はその手順を飛ばし(`REQUIRE_TOOLS: "0"`)、`sync.yml` と `release.yml` は失敗します。ほかに、成果物検査スクリプトの GNU 固有フラグ、`GITHUB_TOKEN` で作成した PR で CI が起動するか、[repo-settings.md](../repo-settings.md) のルールセットや環境設定の挙動も未検証です。
- **オプトイン用 description 接頭辞。** Crew に `disable-model-invocation` 相当がないため、接頭辞で Crew の自動選択を防げない可能性があります。
- **更新中にファイルが入れ替わるときの Crew の挙動**と、Crew が導入済みファイルを移動し得る場所の一覧。
- **`doctor` 内の実バイナリでの `kirocrew agent validate`。** 偽バイナリでのみ試験。実際の「コマンドなし」メッセージの文言は不明です。
- **`release.json` の `lock_sha256`。** インストール時には検査していません。

## 現在の出力の制約と欠陥

- **宙に浮いた参照。** 生成スキルの一部(`teach`、`blast-radius`、`architect`、`why`)が、生成されていない `pstack-how` と `pstack-arena` を参照します。C1 のみのインストールでは未解決のままです。
- **denylist の穴。** `Task` と `readonly` は、部分一致だと通常の文章に当たるため denylist に入っていません。
- **`typescript-best-practices`。** 上流の自動起動キー `paths:` は、Crew に確認済みの等価物がないため削除しています。
- **Crew バージョン。** 確認したのは 0.17.0 のみで、`min_crew_version` もそれに設定しています。
- **push。** 開発に使った Crew のサンドボックスは GitHub へ push できません。メンテナが手元の端末から push します。
- **Crew の事実**([スパイク](../research/kiro-crew-spike.md)、0.17.0): 未知の frontmatter キーは無視される。スキル索引の description は 300 文字で切られる。`session_create` はエージェントに公開されないため `spawn_run` のみ使う。`skills/auto/` の外のスキルを Crew はアーカイブしない。
