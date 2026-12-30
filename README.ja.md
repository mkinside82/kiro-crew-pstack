# Kiro Crew Pstack

[English](README.md)

> **非公式の独立した移植です。** 本プロジェクトは Cursor、Kiro、上流プロジェクトの作者とは無関係で、提携・推奨・後援を受けていません。[pstack](https://github.com/cursor/plugins/tree/main/pstack)(MIT、Lauren Tan 作)を [Kiro Crew](https://kiro.dev/docs/crew) 向けに適応した別の成果物です。別ランタイム向けの参考実装 [chhoumann/orca-pstack](https://github.com/chhoumann/orca-pstack)(MIT)を設計の参考にしましたが、そのコードはコピーしていません。帰属表示は [NOTICE.md](NOTICE.md) を参照してください。

## 状態: MVP・プレリリース

バージョンは `0.1.0-dev` です。同期エンジン、生成スキルとエージェント、インストーラは検証用の一時環境で動作します(`npm test`: Node v26 で 192 件成功)。実際の Kiro Crew では、`poteto-agent` への委譲と2件の並列実行を最小限確認済みです([結果](docs/reviews/live-verification.md)、英語)。[既知の制限](#既知の制限)を参照してください。

## 含まれるもの

- `generated/skills/` に `pstack/` スキル 57 個: Poteto Mode(`poteto-mode`、プレイブック 22 本、worker 契約)、principle スキル、その他の上流スキル([互換性マトリクス](docs/compatibility-matrix.md)参照)。
- `generated/agents/` にエージェント 2 つ: `poteto-agent` と `comment-sicko`。どちらもモデルを固定しません。
- `poteto-mode` に追記した移植側のランタイム文: ルートのオーケストレータは Kiro Crew の Conductor です。Poteto Mode は 1 セッションで 1 タスクにつき 1 つのプレイブックを選び、`spawn_run` で委譲します(同時最大 3、深さ 1、`spawn_run` ごとに `max_turns`)。第二のオーケストレーション層は持ちません。ヘルパーは既定モデルを使い、別モデルは利用者が指名した場合のみです。

## クイックスタート

Node.js 20 以上(実行確認は Node v26 のみ)と Kiro Crew のホームディレクトリが必要です。

```sh
git clone https://github.com/mkinside82/kiro-crew-pstack.git
cd kiro-crew-pstack
node tools/install.mjs install --dry-run   # 変更内容の確認(書き込みなし)
node tools/install.mjs install             # スキル(skills/pstack/ 以下)とエージェントを導入
node tools/install.mjs status              # 導入状況の確認
```

使うときは Kiro Crew のチャットで明示的に読み込みます。例: `$poteto-mode このバグを直して`(普通の文で名前を書くだけでは、1回の確認で読み込まれませんでした)。Poteto Mode は名前を指定したときだけ起動する想定です(`disable-model-invocation` 相当がないため、生成した description に opt-in の接頭辞を付けていますが、効果は未検証です)。ルートは Conductor のままで、Poteto Mode は `spawn_run` で `poteto-agent` に委譲します。

以前の版を入れている場合は、`git pull` のあと `node tools/install.mjs update` と `node tools/install.mjs doctor` を実行してください。`update` はインストーラが記録したファイル(旧 `pstack-*` 名を含む)だけを入れ替え、あなたのスキルや agent と名前がぶつかる場合は何も書かずに止まります。

先に一時フォルダで一連の流れを試す方法は[インストール](docs/ja/installation.md)を参照してください。

## 更新と上流への追従

- `upstream/lock.json` が `cursor/plugins` の上流コミットを 1 つ固定します(完全な SHA とファイルごとの blob ハッシュ)。
- `.github/workflows/upstream-watch.yml` が毎日実行され、上流がロックより進んでいれば報告します。`.github/workflows/sync.yml` は毎週(と手動で)実行され、固定ルール(LLM なし)で `generated/` を再生成して検証し、人が確認するためのプルリクエストを作ります。自動マージはしません。想定外の上流変更があると、ファイルを書かずに停止します。
- 同期 PR をマージした後の更新は、`git pull` のあと `node tools/install.mjs update` です。`pin` と `rollback` も使えます。
- GitHub 上で CI、上流監視、Sync は成功しました。リポジトリ設定は [docs/repo-settings.md](docs/repo-settings.md)(英語)にあります。

## 既知の制限

未検証:

- 実際の Kiro Crew: ダッシュボードのチャットで送るメッセージでは、`$poteto-mode` でスキルが読み込まれます。`spawn_run` の子セッションやスキル本文では `$` が展開されず、環境によっては `skill_search` もありません。そのため各スキルに読み込み手順(`<pstack root>/<name>/SKILL.md` をファイル読み取り、だめなら `load_resource`、次に `skill_search`)を書き、子への依頼文には `$<name>` ではなく絶対パスを書く決まりにしました。`$` なしで名前を書くだけでは読み込まれず、名前なしの依頼でも読み込まれませんでした(3回中3回)。`cron_add` / `monitor_*` による PR の監視は未検証です。[確認結果2](docs/reviews/live-verification-2.md)、[確認結果3](docs/reviews/live-verification-3.md)(英語)。
- GitHub Actions: 同期 PR の作成(`open-pr`)。上流が変わったときだけ動きます。
- Node 20(使えたのは Node v26 のみ)。
- opt-in 接頭辞(Crew に `disable-model-invocation` 相当がない)と、`.kiro/skills` のプロジェクト配置。

未対応: `show-me-your-work` と `setup-pstack` は移植していません(プレイブックは代わりに通常のログファイルを案内します)。モデルの役割別指定、Cursor のクラウドエージェント、Automations、Cursor 組み込みスキルは除去しました。Windows も対象外です。

上流との差分: [docs/reviews/parity-gaps.md](docs/reviews/parity-gaps.md)(英語)に、まだ再現できていない部分や振る舞いが違う部分を、再現に使える Kiro Crew の機能と判定つきで一覧にしています。`partial` の項目は Kiro Crew 側の制約によるものです(例: モデルにスキルを選ばせない設定がない、モデル一覧に Gemini がない、Cursor のクラウドエージェントがない)。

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
