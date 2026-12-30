# トラブルシューティング

> 非公式の独立した移植です。Cursor、Kiro、上流の作者とは無関係です。英語版: [docs/troubleshooting.md](../troubleshooting.md)

ツールのエラーは標準エラーに `STOP <name>: <reason> [<where>]` の 1 行で出ます。まず `node tools/install.mjs doctor` と `status` を実行してください(どちらも `--json` 可)。

## インストーラ

| 症状 | 原因と対処 |
|---|---|
| 終了コード 2、「foreign file」とパス一覧 | インストーラが書きたい場所に、マニフェストにないファイルがあります。何も書いていません。そのファイルを移動・改名・削除してから再実行してください。インストーラは上書きしません。 |
| 終了コード 2、Crew ホームがない | `user` スコープには Crew ホーム(既定 `~/.kiro/crew`)が必要です。Kiro Crew を使って作成するか、`--crew-home <dir>` または `KIROCREW_HOME` を指定してください。 |
| 終了コード 2、「pinned」 | `update` は固定されたリリースから動きません。`pin --unpin` するか、新しい版に pin し直してください。 |
| 終了コード 2、Crew が古い/読めない | Crew がリリースの `min_crew_version`(0.17.0)より古いか、`kirocrew --version` に失敗しました。`--crew-bin <path>` か `KIROCREW_BIN` で実行ファイルを指定してください。 |
| 終了コード 2、「partial-install」 | 前回の実行が完了していません(`pending.json` が残存)。`rollback` してから再試行してください。 |
| 終了コード 2、ロック保持中 | 別の実行が動作中です。死んだプロセスのロックは自動で回収されます。 |
| `update` 後に終了コード 5 | インストール済みファイルを編集したため残しました。新版は `<file>.pstack-new` として隣にあります。手動で統合し、`.pstack-new` を削除してください。 |
| `doctor` が「archived」と報告 | Crew が管理ファイルを移動しました(`archive/` や `.superseded` など)。インストーラは再作成しません。移動先の一覧は推測で、未検証です。 |
| `doctor` が description の近似重複を警告 | 2 つのスキルの description が非常に似ています(類似度 0.8 超。閾値は実データで未測定)。警告のみです。 |
| `doctor` がエージェント検証を省略 | `kirocrew` が見つかりません。`--crew-bin` を指定してください。 |
| 途中でおかしくなり、ファイルが中途半端 | `rollback` で `backups/<run-id>/` から直前の状態に戻せます。`rollback --to <run-id>` で複数回分戻せます。 |
| 状態ディレクトリが大きくなる | バックアップを削除するのは `prune --keep N` だけです。 |

## 同期と検証

| 症状 | 原因と対処 |
|---|---|
| `sync:check` が終了コード 3 | `generated/` がロックと規則から作られる内容と違います(編集、欠落、余分なファイル、シンボリックリンク)。`generated/` は手で編集せず、規則かアダプタを直して `npm run sync` してください。 |
| 終了コード 2、置換規則の一致が少ない | 上流の文言が変わりました。上流の差分を確認し `rules/substitutions.json` を更新してください。 |
| 終了コード 2、未分類のパス | 上流に規則に当たらないファイルが増えました。確認のうえ `rules/include.json` か `rules/exclude.json` に追加してください。 |
| 延期クラスで終了コード 2 | 入力が compose/override の処理を要しますが、`rules/compose.json` と `rules/overrides.json` のどの規則も対応していません。レビューのうえ規則を追加してください。 |
| 終了コード 4 | ネットワークや GitHub API の失敗、または `gh` 未ログイン。`gh auth status` を確認するか、`--source git:<dir>` で `cursor/plugins` のローカルクローンを使ってください。 |
| `npm run validate` が `STOP validation-failure` | データファイルが `schemas/` のスキーマに違反しています。メッセージに JSON ポインタが出ます。 |
| インストールされていないスキルをスキルが参照している | `SYNC_REPORT.md` に宙に浮いた参照が一覧されます。インストールが途中で止まっていないか `doctor` で確認してください。 |

## Node

`engines.node` は `>=20` で、ツールは起動時に確認し、古い Node では停止します。実行したのは Node v26 のみです。

## 問題の報告

`STOP` の行、`doctor --json` の出力、Crew のバージョンを添えてください。認証情報や非公開コードは貼らないでください。セキュリティ上の問題は [SECURITY.md](../../SECURITY.md) に従ってください。
