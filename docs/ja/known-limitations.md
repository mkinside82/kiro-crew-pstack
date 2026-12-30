# 既知の制限

> 非公式の独立した移植です。Cursor、Kiro、上流の作者とは無関係です。英語版: [docs/known-limitations.md](../known-limitations.md)

各項目は次のいずれかです。**未検証**(コードや設定はあるが実環境で未実行)、**完全には再現できていないもの**、**未対応**(意図的に除外)、**制約**(プラットフォームや出力についての事実)。

## 未検証

- **スラッシュプロンプト。** Crew が `/why` や `/poteto-mode` を展開するか(Conductor のチャット内を含む)。インストーラが照合する組み込みコマンド一覧は Crew 0.17.1 の静的なコピーで、新しい Crew ではさらに多くの名前が予約される可能性があります。
- **役割別モデル。** セッションが `~/.kiro/steering/pstack/models.md` を読み込むか、ヘルパーがそれに従うか。
- **ループと PR の監視**(`monitor_start`、`cron_add`)、`spawn_continue`、pstack のプレイブックでの `isolate: "worktree"`。
- **スクリプト。** 実行したのは `worktree-audit.sh` のみ。`watch-pr`、`statechart`、`show-me-your-work` のログスクリプト、`ffmpeg` のスライドは未実行です。スクリプトのレビューはエージェントによる静的な読み取りで、オーナーのレビューは未了です。
- **文字起こしの参照**(`list_sessions`、`search_chat_history`、`get_chat_session`): 戻り値の形式は未確認です。
- **モデル自動選択の抑止。** opt-in の description 接頭辞は、Poteto Mode を読み込まなかった名前なしの 3 件の依頼でしか試していません。
- **プレイブック。** どのプレイブックも LLM を通した一連の流れを最後まで実行していません。
- **実際の Kiro Crew チャットでの委譲。** `poteto-agent` への委譲と 2 つの並列 `spawn_run` について、最小限の実機確認は通りました([結果](../reviews/live-verification.md))。`$name` が展開されるのはダッシュボードで入力したメッセージだけで、`spawn_run` の子には展開されないため、依頼文にスキルの絶対パスを入れています([実機確認 2](../reviews/live-verification-2.md)、[実機確認 3](../reviews/live-verification-3.md))。
- **GitHub Actions。** CI、upstream-watch、Sync は GitHub 上で成功しました。Sync の PR 作成(`open-pr`)と、[repo-settings.md](../repo-settings.md) のルールセットと environment の設定は未確認です。
- **Node 20。** 使えたのは Node v26 のみ。
- **プロジェクト配置。** `.kiro/skills/`(検証系スキル)と `.kiro/steering/`(`no-prose`)は Kiro の配置を推測したものです。

## 完全には再現できていないもの

上流の項目で Kiro Crew 上では不可能と分かったものはありません。部分的にしか再現できていないのは 9 件です(`disable-model-invocation`、`paths:` 自動起動、レビュー団の Gemini、Cursor のモデルスラッグ、別バックエンドでのモデル固定、Cursor のクラウドエージェント、Cursor Automations と `make-bot-ui`、`statechart`、`ketchup-video`)。各項目の 1 文の理由は [README](../../README.ja.md) にあり、全体の監査は [reviews/parity-gaps.md](../reviews/parity-gaps.md) です。

## 未対応

- **Windows。**
- **署名付きリリース。** `release.json` は同じツリーのロックで信頼する方式で、署名はありません。
- **プロジェクト単位のスラッシュプロンプト。** スラッシュプロンプトはユーザー単位(`~/.kiro/prompts`)のみです。

## 制約

- **Crew のバージョン。** 確認したのは Crew 0.17.0 と 0.17.1 のみで、`min_crew_version` は 0.17.0 です。
- **push。** 開発に使った Crew のサンドボックスから GitHub へは push できません。メンテナがローカルの端末から push します。
- **スキル索引の予算。** pstack のスキル description は Crew のスキル索引(上限 24,750 文字)の約 65% を使います。`doctor` は 60% を超えると警告し、数えるのは pstack の行だけです。
- **denylist の抜け。** `Task` と `readonly` は、部分一致だと通常の文にも当たるため denylist に入れていません。全プレイブックを人が読んで Cursor 由来の表現を探す作業は未実施です。
- **Crew のプラットフォーム事実**([スパイク](../research/kiro-crew-spike.md)、Crew 0.17.0): 未知の frontmatter キーは無視される。スキル索引の description は 300 文字で切られる。`session_create` はエージェントに公開されないため `spawn_run` のみ使う。Crew は `skills/auto/` 以外のスキルをアーカイブしない。
