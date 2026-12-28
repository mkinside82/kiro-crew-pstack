# 上流との同期

> 非公式の独立した移植です。Cursor、Kiro、上流の作者とは無関係です。英語版: [docs/upstream-sync.md](../upstream-sync.md)

## 固定(pin)

`upstream/lock.json` は `cursor/plugins` の `pstack` ディレクトリを 1 つの完全なコミット SHA で固定し、上流の全ファイルの blob ハッシュとサイズを記録します。現在の固定:

- コミット: `3f7f415a493a0d5d42c8a178469f0146e8e7f6a1`
- `pstack/` を最後に変更したコミット: `aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb`
- pstack バージョン: `0.15.51`、ライセンス MIT(`pstack/LICENSE`)

このファイルを書き込めるのは同期エンジンだけです([ADR-0004](../adr/0004-upstream-version-lock.md))。

## コマンド

```sh
npm run sync                       # ロックから generated/ を再生成
npm run sync:check                 # メモリ上で再生成し、差分があれば終了コード 3
node tools/sync/index.mjs --dry-run            # レポートだけ表示、書き込みなし
node tools/sync/index.mjs --update <40-hex>    # 新しい上流コミットを取り込む
```

オプション: `--source gh`(既定。`gh api` を使い、blob はハッシュ単位で一時ディレクトリにキャッシュ)、`--source git:<dir>`(`cursor/plugins` のローカルクローン)、`--report <file>`。

終了コード: `2` 未対応または未分類の入力、`3` 検証失敗または差分、`4` ネットワーク/API エラー、`1` 内部エラー。最初の書き込み前にすべての検査を行うため、停止時は何も書きません。

## 1 回の実行で行うこと

1. ロック、`rules/*`、`adapter/adapter.json` を検証。
2. `pstack/` のツリーを取得。シンボリックリンク、サブモジュール、異常なモード、危険なパス、大文字小文字や Unicode の衝突を拒否。固定コミットではツリーがロックと完全一致する必要があります。
3. 上流の全パスをちょうど 1 回分類(license、exclude、include の `generate` または `defer`)。一致なし、または 2 重一致は停止。
4. `generate` 対象は blob ハッシュ、サイズ上限(1 MiB)、UTF-8 を確認し、`rules/substitutions.json` を順に適用。期待回数より一致が少ない規則があれば停止(上流の文言が変わった)。
5. `SKILL.md` の frontmatter を正規化。`name` と `description` を残し、Cursor 専用キーは削除、未知のキーは停止。名前に `pstack-` を付与。
6. 出力検査: denylist のトークンは失敗。生成もされず延期予定でもないスキルへの参照も失敗。
7. `generated/`、(`--update` ではロック)、`SYNC_REPORT.md` の順に書き込み。

現在の固定での結果: 上流 643 ファイルを分類し、生成 39(スキル 38)、ライセンス 1、延期 51(20 項目)、除外 552。

## 上流の更新

`--update <sha>` で新しいロックを書き、再生成します。上流ライセンスの blob が変わると、人の確認のため停止します。レポートは追加・変更・削除・改名された上流パスを列挙します。`generated/` の差分は通常の変更と同様にレビューし、上流テキストは「データ」なので、エージェントへの指示が混ざっていないかも確認してください。

## 自動化(作成済み・未実行)

`.github/workflows/` のワークフローが定期実行を担う設計ですが、**GitHub 上では一度も動かしていません**。

- `upstream-watch.yml`: ロックと上流の差を毎日読み取り専用で報告。
- `sync.yml`: 読み取り専用の `sync` ジョブが成果物を作り、書き込み権限を持つ別ジョブ `open-pr` が `sync/pstack-<sha12>` ブランチに適用して PR を作成。自動マージはしません([ADR-0013](../adr/0013-ci-cd-least-privilege.md))。

既知の不一致: ワークフローは存在しない `tools/sync.mjs` と `tools/generate.mjs` を呼びます。実際のエンジンは `tools/sync/index.mjs` で、更新は位置引数ではなく `--update <sha>` です。`ci.yml` は警告を出してその手順を飛ばしますが、`sync.yml` は失敗する設定です。同期を有効にする前に、ワークフローとツールを一緒に直してください([既知の制限](known-limitations.md)、[リポジトリ設定](../repo-settings.md))。

## まだ生成されないもの

マトリクスの C3/C4 クラスのスキル(`poteto-mode`、`poteto-help`、`figure-it-out`、`automate-me`、`swarm`、`arena`、`interrogate`、`how`、`recall`、`ketchup`、`no-comments`、検証系 4 種、`reflect`、`no-prose`、`show-me-your-work`、`setup-pstack`)と上流の `agents/`。一覧は `SYNC_REPORT.md` にあります。生成済みスキルの一部は、まだ存在しない `pstack-how` と `pstack-arena` を参照しています。
