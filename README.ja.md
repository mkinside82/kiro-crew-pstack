# Kiro Crew Pstack

[English](README.md)

> **非公式の独立した移植です。** 本プロジェクトは Cursor、Kiro、上流プロジェクトの作者とは無関係で、提携・推奨・後援を受けていません。[pstack](https://github.com/cursor/plugins/tree/main/pstack)(MIT、Lauren Tan 作)を [Kiro Crew](https://kiro.dev/docs/crew) 向けに適応した別の成果物です。別ランタイム向けの参考実装 [chhoumann/orca-pstack](https://github.com/chhoumann/orca-pstack)(MIT)を設計の参考にしましたが、そのコードはコピーしていません。帰属表示は [NOTICE.md](NOTICE.md) を参照してください。

## 状態: プレリリース

バージョンは `0.1.0-dev` です。同期エンジン、生成器、インストーラは `npm test` に通ります(235 件、Node v26)。実際の Kiro Crew では、`poteto-agent` への委譲と2件の並列実行を最小限確認済みです([結果](docs/reviews/live-verification.md)、英語)。完全再現のために加えた機能の多くは、実際の Crew セッションでは未実行です。[既知の制限](#既知の制限)を参照してください。

## 含まれるもの

- `generated/skills/` にスキル 61 個: Poteto Mode(`poteto-mode`、プレイブック 22 本、worker 契約)、principle スキル、その他の上流スキル([互換性マトリクス](docs/compatibility-matrix.md))、移植した `setup-pstack`・`show-me-your-work`・`statechart`・`ketchup-video`。
- エージェント: `poteto-agent` と `comment-sicko`(生成、モデル固定なし)、`poteto`(インストーラが書き出す。チャット全体で Poteto Mode に従うチャット用エージェント)。
- `~/.kiro/prompts/` にスラッシュプロンプト 55 個。上流スキルごとに 1 つで、名前は上流と同じです(`/poteto-mode`、`/why` など)。
- 上流のスクリプト。ハッシュを固定した許可リスト(`rules/scripts-allow.json`)から同梱します。
- Kiro Crew 向けのランタイム文: ルートのオーケストレータは Conductor です。Poteto Mode は 1 タスクにつき 1 つのプレイブックを選び、`spawn_run` で委譲します(同時最大 3、深さ 1、毎回 `max_turns`)。ループは `monitor_start` と `cron_add`、再開は `spawn_continue`、隔離は `isolate: "worktree"` に対応させています。

## クイックスタート

Node.js 20 以上(実行確認は Node v26 のみ)と Kiro Crew のホームディレクトリが必要です。

```sh
git clone https://github.com/mkinside82/kiro-crew-pstack.git
cd kiro-crew-pstack
node tools/install.mjs install --dry-run   # 変更内容の確認(書き込みなし)
node tools/install.mjs install             # スキル(skills/pstack/ 以下)、エージェント、スラッシュプロンプトを導入
node tools/install.mjs status
node tools/install.mjs doctor              # 名前の衝突、索引の大きさ、実行環境を確認
```

先に一時フォルダで一連の流れを試す方法は[インストール](docs/ja/installation.md)を参照してください。

## 使い方

- **スラッシュ起動。** `/poteto-mode このバグを直して`、`/why`、`/arena` のように打ちます。各プロンプトは、スキルのファイルを読み、入力した文を依頼として扱うようエージェントに指示します。名前が組み込みコマンドや自分のプロンプト・エージェントとぶつかる場合、インストーラは何も書かずに止まります。ダッシュボードで打つメッセージでは `$poteto-mode` も使えます。
- **エージェント。** 最初のメッセージから Poteto Mode に従うチャットには `poteto` エージェントを選びます。`poteto-agent` は Poteto Mode が委譲先に使うヘルパーです。
- **モデル。** `/setup-pstack` を実行します。`kirocrew models --json` でモデルを一覧し、予算を尋ね、`~/.kiro/steering/pstack/models.md` を書きます。以後 Poteto Mode、`arena`、`swarm`、`interrogate` は `spawn_run` ごとに `model` と `reasoning_effort` を渡します。このファイルがなければ、ヘルパーはすべて既定モデルを使います。
- **スクリプト。** 許可リストにある上流スクリプト(と、上流の blob に固定した移植側スクリプト)だけを同梱し、どれかが変わると同期は止まります。インストーラは何も実行せず、導入したファイルに実行権限はありません。`bash ...`、`sh ...`、`bun ...` で呼びます。`watch-pr`、`worktree-audit.sh`、`show-me-your-work` のログスクリプト、`statechart` の実行部が含まれます。`watch-pr` と `statechart` は初回に依存物をダウンロードし、TLA+ を使う `statechart` は Java と `tla2tools.jar` もダウンロードします。`doctor` は実行環境(bun、bash、git、jq、gh、node、mise、java、ffmpeg)の有無を表示するだけで、何も導入しません。
- **更新。** `git pull` のあと `node tools/install.mjs update --dry-run`、`update`、`doctor` の順に実行します。`update` はインストーラが記録したファイル(旧 `pstack-*` 名を含む)だけを入れ替え、名前が衝突する場合は何も書かずに止まります。別のツール(例: Orca のフック)が導入済みエージェントを編集していた場合、`update` はそのファイルを残し、`doctor` が警告します。そのファイルをそのまま受け入れるには `node tools/install.mjs adopt <パス>` を実行します。現在のハッシュを記録するだけで、ファイルは上書きしません。`pin` と `rollback` も使えます。

## 更新と上流への追従

- `upstream/lock.json` が `cursor/plugins` の上流コミットを 1 つ固定します(完全な SHA とファイルごとの blob ハッシュ)。
- `.github/workflows/upstream-watch.yml` が毎日実行され、上流がロックより進んでいれば報告します。`.github/workflows/sync.yml` は毎週(と手動で)実行され、固定ルール(LLM なし)で `generated/` を再生成して検証し、人が確認するためのプルリクエストを作ります。自動マージはしません。想定外の上流変更があると、ファイルを書かずに停止します。
- GitHub 上で CI、上流監視、Sync は成功しました。リポジトリ設定は [docs/repo-settings.md](docs/repo-settings.md)(英語)にあります。

## 再現できなかったもの・部分的な再現

全体の監査: [docs/reviews/parity-gaps.md](docs/reviews/parity-gaps.md)(英語)。Kiro Crew で不可能と判断した上流の項目はありません。次は一部しか再現できていないものです。

| 項目 | 理由 |
|---|---|
| `disable-model-invocation`(`poteto-mode` を明示指定のみにする設定) | Kiro Crew にはモデルがスキルを選ぶのを止めるスキル単位の設定がなく、トリガー設定でも索引からスキルを隠せないため、description に opt-in の接頭辞を付けています。 |
| `typescript-best-practices` の `paths:` による自動起動 | Kiro Crew の `triggers` と `repo_scope` は語句かプロジェクトのパスに一致する仕組みで、ファイルのグロブは使えないため、`.ts` を開いても自動では起動しません。 |
| レビューパネルの Gemini | Kiro Crew のモデル一覧に Gemini がないため、パネルは Claude、GPT、Grok、DeepSeek 系の混成になります。 |
| `-fast` などの Cursor 固有のモデル名 | Kiro Crew には存在せず、推論の強さは別パラメータの `reasoning_effort` で指定します。 |
| 別バックエンドでのモデル固定 | モデルの固定は既定のバックエンドでだけ効き、別のバックエンドでは推論の強さだけが効きます。 |
| Cursor のクラウドエージェント | Kiro Crew にはなく、近いものの `kirocrew cloud` は利用者自身の AWS インスタンスで動き、費用は利用者の負担です。 |
| Cursor Automations(Benny ボット)と `make-bot-ui` | Kiro Crew には cron と受信 webhook がありますが、これらは Cursor の製品で書き直しが必要なため、同梱していません。 |
| `statechart` | Bun か新しめの Node が必要で、TLA+ には mise と、初回の Java と `tla2tools.jar` のダウンロードが必要です。実行前にスキルが確認を取ります。 |
| `ketchup-video` | Crew の外にある `ffmpeg` とスライドの素材が必要で、なければテキスト版の `ketchup` に切り替えます。 |

## 既知の制限

実際の Kiro Crew セッションでは未検証(ドキュメント、ソース、コマンド出力のみで確認):

- スラッシュプロンプト: Crew が `/why` や `/poteto-mode`(Conductor のチャット内を含む)を展開するか。組み込みコマンドの一覧は Crew 0.17.1 の静的な写しで、新しい Crew ではさらに予約名が増える可能性があります。
- セッションが `~/.kiro/steering/pstack/models.md` を読み込むか、ヘルパーがそれに従うか。
- ループと PR の監視(`monitor_start`、`cron_add`)、`spawn_continue`、`isolate`。
- 許可リストのスクリプト: 実行したのは `worktree-audit.sh` だけです。`watch-pr`、`statechart`、ログスクリプト、`ffmpeg` のスライドは実行していません。スクリプトの確認はエージェントによる静的な読み取りで、オーナーの確認は未了です。
- 会話履歴の参照(`list_sessions`、`search_chat_history`、`get_chat_session`): 返却形式は未確認です。
- モデルによる自動選択の抑止: opt-in 接頭辞は、名前なしの依頼 3 回で読み込まれなかったこと以外は未検証です。
- どのプレイブックも、LLM での通しの実行は未確認です。
- `$name` はダッシュボードで打ったメッセージでだけ展開され、`spawn_run` の子セッションでは展開されないため、依頼文にはスキルの絶対パスを書きます。[確認結果2](docs/reviews/live-verification-2.md)、[確認結果3](docs/reviews/live-verification-3.md)(英語)。

その他の制限:

- pstack のスキル説明は Crew のスキル索引(上限 24,750 文字)の約 65% を使います。`doctor` は 60% を超えると警告しますが、数えるのは pstack の行だけです。
- スラッシュプロンプトはユーザー範囲(`~/.kiro/prompts`)のみです。
- GitHub Actions での同期 PR の作成(`open-pr`)、Node 20、`.kiro/skills` のプロジェクト配置は未検証です。Windows は対象外です。

詳細: [docs/ja/known-limitations.md](docs/ja/known-limitations.md)

## ドキュメント

- [インストール](docs/ja/installation.md)
- [アーキテクチャ](docs/ja/architecture.md)
- [上流との同期](docs/ja/upstream-sync.md)
- [トラブルシューティング](docs/ja/troubleshooting.md)
- [既知の制限](docs/ja/known-limitations.md)
- 英語のみ: [評価](docs/evaluation.md)、[リポジトリ設定](docs/repo-settings.md)、[ADR](docs/adr/README.md)、[互換性マトリクス](docs/compatibility-matrix.md)、[CONTRIBUTING](CONTRIBUTING.md)、[CHANGELOG](CHANGELOG.md)、[SECURITY](SECURITY.md)

## ライセンスと帰属

本リポジトリは MIT ライセンスです([LICENSE](LICENSE))。生成スキルは pstack(MIT、Copyright 2026 Lauren Tan)から派生しており、上流ライセンス全文は `generated/licenses/LICENSE-upstream-pstack` に原文のまま含まれます。詳細は [NOTICE.md](NOTICE.md) を参照してください。
