# Kiro Crew Pstack

[English](README.md)

> **非公式の独立した移植です。** 本プロジェクトは Cursor、Kiro、上流プロジェクトの作者とは無関係で、提携・推奨・後援を受けていません。[pstack](https://github.com/cursor/plugins/tree/main/pstack)(MIT、Lauren Tan 作)を [Kiro Crew](https://kiro.dev/docs/crew) 向けに適応した別の成果物です。別ランタイム向けの参考実装 [chhoumann/orca-pstack](https://github.com/chhoumann/orca-pstack)(MIT)を設計の参考にしましたが、そのコードはコピーしていません。帰属表示は [NOTICE.md](NOTICE.md) を参照してください。

## 状態: 実験的・プレリリース

バージョンは `0.1.0-dev` です。ツール類は検証用の一時環境で動作しますが、実際の Kiro Crew へのインストールは未検証です。本番環境では使わないでください。

| 領域 | 状態 |
|---|---|
| 同期エンジン(固定・取得・分類・変換・生成) | 実装済み。単体テスト 120 件が成功(ローカルは Node v26) |
| 生成済みスキル | 38 個(`pstack-principle-*` 24 個とその他 14 個)。`generated/` にコミット済み |
| インストーラ(install, update, status, doctor, uninstall, pin, rollback, prune) | 実装済み。一時ディレクトリと偽の `kirocrew` で試験 |
| Poteto Mode 本体(`poteto-mode` スキル、プレイブック、worker 契約) | **未実装**(計画中)。[既知の制限](docs/ja/known-limitations.md)参照 |
| 移植側エージェント(`pstack-*.json`) | **未実装** |
| 実際の Kiro Crew へのインストール | **未検証** |
| Node 20 での実行 | **未検証**(利用できたのは Node v26 のみ) |
| GitHub Actions ワークフロー | 作成済み・ローカルで lint 済み。**GitHub 上では一度も実行していません** |

## 何をするか

1. `cursor/plugins` の上流コミットを `upstream/lock.json` に固定します(完全な SHA とファイルごとの blob ハッシュ)。
2. 固定ルール(`rules/`、`adapter/`)でテキストを変換し、Kiro Crew 用スキルを `generated/` に生成します。LLM は使わず、上流の内容は信頼できないデータとして扱い、実行しません。
3. 結果を `pstack-` 接頭辞付きでインストールします。マニフェストで管理し、自分のものではないファイルは上書きせず、バックアップとロールバックがあります。

## クイックスタート(クローンから)

Node.js 20 以上が必要です。`sync` には GitHub CLI(`gh`)も必要です。

```sh
npm test                                  # 単体テスト
npm run validate                          # データファイルのスキーマ検査
node tools/install.mjs install --dry-run  # インストール内容の確認(書き込みなし)
```

実際のインストール手順と検証状況は[インストール](docs/ja/installation.md)を参照してください。

## ドキュメント

- [インストール](docs/ja/installation.md)
- [アーキテクチャ](docs/ja/architecture.md)
- [上流との同期](docs/ja/upstream-sync.md)
- [トラブルシューティング](docs/ja/troubleshooting.md)
- [既知の制限](docs/ja/known-limitations.md)
- 英語のみ: [評価](docs/evaluation.md)、[リポジトリ設定](docs/repo-settings.md)、[ADR](docs/adr/README.md)、[互換性マトリクス](docs/compatibility-matrix.md)、[CONTRIBUTING](CONTRIBUTING.md)、[CHANGELOG](CHANGELOG.md)、[SECURITY](SECURITY.md)

## ライセンスと帰属

本リポジトリは MIT ライセンスです([LICENSE](LICENSE))。生成スキルは pstack(MIT、Copyright 2026 Lauren Tan)から派生しており、上流ライセンス全文は `generated/licenses/LICENSE-upstream-pstack` に原文のまま含まれます。詳細は [NOTICE.md](NOTICE.md) を参照してください。
