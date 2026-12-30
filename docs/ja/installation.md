# インストール

> 非公式の独立した移植です。Cursor、Kiro、上流の作者とは無関係です。英語版: [docs/installation.md](../installation.md)

**状態: プレリリース。** インストーラは一時ディレクトリと偽の `kirocrew` で試験しています。実際の Crew のインストールでの最小限の実機確認は、`poteto-agent` への委譲と 2 つの並列 `spawn_run` について通りました([結果](../reviews/live-verification.md))。Crew のチャット内から実際の `~/.kiro` に対して実行したインストールは `~/.kiro/agents` への `EPERM`(チャットのサンドボックスがエージェント定義を保護)で止まり、自動でロールバックされました。`install` は自分の端末から実行してください([実環境の確認](../reviews/real-env-check.md))。スラッシュプロンプトの展開など未検証の項目は[既知の制限](known-limitations.md)にあります。

## 必要なもの

- Node.js 20 以上。これまで使ったのは Node v26 のみで、Node 20 は**未検証**です。
- Kiro Crew のホームディレクトリ。存在しないとインストーラは実行を拒否します。確認したのは Crew 0.17.0 と 0.17.1 で、`adapter/adapter.json` の `min_crew_version` は `0.17.0` です。
- macOS または Linux。Windows は非対応です。
- GitHub CLI(`gh`)は `sync` にのみ必要で、インストーラには不要です。

npm パッケージやリリース配布はまだありません。このリポジトリのクローンから実行します。インストーラはネットワークを使いません。

## コマンド

`node tools/install.mjs <command> [options]` の形で実行します。

| コマンド | 内容 |
|---|---|
| `install` | `--source`(既定 `generated/`)のリリースをインストール。導入済みなら拒否 |
| `update` | `--source` のリリースへ更新。未導入、または別リリースに固定中なら拒否 |
| `status [--json]` | リリース、固定、上流コミット、ファイル数、マニフェストの場所 |
| `doctor [--json]` | 健全性検査(Node、マニフェスト、ファイル状態、残骸、Crew バージョン、導入済みエージェントへの `kirocrew agent validate`、pstack 行が使うスキル索引(24,750 文字)の割合(60% 超で警告)、使えるランタイム(bun、bash、git、jq、gh、node、mise、java、ffmpeg)の一覧。何もインストールしない)。問題があれば終了コード 3 |
| `uninstall` | マニフェストとハッシュが一致するファイルだけ削除。変更済みは残す。事前にバックアップ |
| `adopt <path>` | 管理下のファイルの今の内容をインストール済みの版として受け入れる(他のツールが変更した場合用)。manifest を更新し `<path>.pstack-new` を消す。ファイル自体は変更しない。 |
| `pin <version>` / `pin --unpin` | `update` が別リリースへ進むのを止める/解除 |
| `rollback [--to <run-id>]` | 直近の実行(または `<run-id>` まで)を取り消す |
| `prune [--keep N]` | 古いバックアップを削除(既定は直近 3 件を残す) |

オプション: `--dry-run`(何も書かない)、`--source <dir>`、`--prefix <dir>`、`--crew-home <dir>`、`--state-dir <dir>`、`--project <dir>`、`--crew-bin <path>`(または環境変数 `KIROCREW_BIN`)、`--json`。

終了コード: `0` 成功、`1` 内部エラーまたは失敗(復元済み)、`2` 書き込み前に停止(危険なパス、他者のファイル、固定中、Crew が古い、中途半端な導入、使い方の誤り)、`3` 検証失敗、`5` 完了したがローカルのファイルを残した。

## まず安全に試す

`--dry-run` は状態ディレクトリも含め何も書きません。

```sh
node tools/install.mjs install --dry-run
```

ホームを汚さずに一連の流れを試すには `--prefix` を使います。HOME、Crew ホーム、状態ディレクトリがすべてその一時フォルダ配下になります。

```sh
mkdir -p /tmp/kcp-try/.kiro/crew
node tools/install.mjs install --prefix /tmp/kcp-try
node tools/install.mjs status --prefix /tmp/kcp-try
node tools/install.mjs uninstall --prefix /tmp/kcp-try
```

## ファイルの置き場所

- スキル: `<crew-home>/skills/pstack/<name>/`(上流と同じ名前。Crew では `pstack/<name>` として列挙され、`$poteto-mode` で読み込めます)。Crew ホームは `--crew-home`、なければ `KIROCREW_HOME`、なければ `~/.kiro/crew`。
- エージェント(`poteto-agent`、`comment-sicko`、`poteto`): `~/.kiro/agents/<name>.json`。`poteto` は常時モードで、`/agent poteto` にするとそのチャットは最後まで poteto-mode スキルに従います。プロンプトにスキルの絶対パスを入れるため、インストール時に生成します。
- スラッシュ起動: スキルごとに保存プロンプト `~/.kiro/prompts/<name>.md`(`slash_command: true`)を1つ置きます。`/poteto-mode`、`/why` などがダッシュボード、Telegram、cron、サブエージェントで使えます(Slack と Discord は不可)。各プロンプトは `<pstack root>/<name>/SKILL.md` を読ませ、コマンドの後ろの文字列が `{arg}` に入ります。ユーザースコープのみ(Crew は `~/.kiro/prompts` だけを読むため)。スキル名が Crew の組み込みコマンドと同じ、または同名のプロンプトかエージェントが既にある場合は、何も書かずに止めて一覧を出します。
- 他のツール(Orca が agent に `hooks` を足すなど)が管理下のファイルを変えた場合、新しい版が前回インストールと同じ内容なら `update` はそのファイルを残し(「locally modified by another tool, kept」)、`.pstack-new` も作らず、`doctor` は FAIL でなく warn にします。`adopt <path>` で今の内容を正式に受け入れられます。
- スクリプト: 許可リストにある上流のスクリプトは、各スキルのフォルダ内に入ります(`rules/scripts-allow.json`)。インストーラは何も実行せず、インストールされたファイルに実行権限はありません。`bash ...`、`sh ...`、`bun ...` として呼び出してください。
- モデル: `/setup-pstack` を実行すると `~/.kiro/steering/pstack/models.md` を書きます。インストーラは作りません。
- ライセンス: `skills/pstack/licenses/`(`SKILL.md` のない普通のディレクトリ)
- 状態: `${XDG_DATA_HOME:-~/.local/share}/kiro-crew-pstack/`(`manifest.json`、`release.json`、`backups/`、`staging/`、`user-overrides/README.md`)
- `--project <dir>` を付けると `<dir>/.kiro/skills` と `<dir>/.kiro/agents` に入ります。

## 安全面の動作

- マニフェストにない既存ファイルが対象パスにあると、書き込み前に全体を中止します。
- `install` と `update` の前に名前を検査します。この版が入れる名前を、Crew が列挙するスキル(どのフォルダのものでも、組み込みも取り込み分も)やエージェントが既に使っていれば、衝突した名前をすべて表示して何も書かずに止まります。あなたのファイルは上書きしません。
- 0.1.x(`pstack-` 接頭辞付きの名前)からの更新: `node tools/install.mjs update` が、古いマニフェストにある `pstack-*` のファイルを削除し(編集済みは残して終了コード 5)、新しい名前をインストールします。マニフェストにないファイルには触りません。
- 自分で編集したファイルは更新時に残し、新版は `<file>.pstack-new` として隣に置きます(終了コード 5)。
- Crew の `config.json`、`config.local.json`、フックは開きません。
- 実行ごとにバックアップを取り、エラー時は自動で復元します。

## スキルのオプトイン

Crew には、モデルがスキルを選ぶのを止めるスキル単位のスイッチがなく、上流の `disable-model-invocation` に相当するものがないため、生成スキルの description にオプトイン用の接頭辞を付けています。これで Crew が勝手にスキルを選ぶのを防げるかは**未検証**です。

## アンインストールとロールバック

`uninstall` は未変更の管理ファイルを削除します。`rollback` は直前の実行(アンインストールも含む)を取り消します。[トラブルシューティング](troubleshooting.md)も参照してください。
