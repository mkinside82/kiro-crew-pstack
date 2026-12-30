verdict: pass

# 完全再現 検証(独立確認)

対象: main a70bc2d。確認日 2026-12-30。コードは修正していない。実環境の ~/.kiro には書いていない(一時 prefix `--prefix <mktemp -d>` と /tmp の複製だけを使用)。

## 1. テストと再生成: 通過
- `npm test` -> tests 235 / pass 235 / fail 0。
- `node tools/generate.mjs --check` -> `check ok: 161 generated files, diff vs disk +0 ~0 -0`。
- `node tools/validate.mjs` -> 全 `ok`(overrides, compose, include, scripts-allow, adapter ほか)。
- `node tools/sync.mjs --check` -> エラー出力なし。実行後 `git status generated` は 0 件。
- 注: 検証中に docs/ 配下 11 ファイルが「変更あり」と表示された。私は docs を書いていない。別担当の未コミット作業と判断し、コミットに含めていない。

## 2. 一時環境の一巡: 通過
`node tools/install.mjs <cmd> --prefix $P`(事前に無関係な .kiro/agents/foreign.json と skills/other/x を置いた)。
- install -> done。doctor -> `219 file(s) ok`, `healthy`(warn は skill index 使用率 69% のみ)。
- 入ったもの: `.kiro/prompts/why.md` ほか上流名の保存プロンプト(61 本)、`.kiro/agents/poteto-agent.json`・`poteto.json`・`comment-sicko.json`、`.kiro/crew/skills/pstack/<name>/SKILL.md`(61 スキル)。
- update -> done。doctor -> healthy。
- 他ツール変更: poteto-agent.json の description を書き換え -> update は `keptLocal: 1 ... (locally modified by another tool, kept)`、ファイルは変更後のまま。doctor は `warn modified by another tool (kept; 'adopt' accepts it)`。`adopt` 後の doctor は warn が消えた。
- uninstall -> pstack のファイルは全て消えた。残ったのは backups/ と user-overrides/README.md(rollback 用と案内で意図的)と、kirocrew CLI 自身の実行時ファイル(gateway.log、sqlite 等)のみ。foreign.json と skills/other/x のハッシュは前後で同一。
- 同名衝突: `.kiro/prompts/why.md` に自作ファイルを置いて install -> `STOP foreign-file: 1 conflict(s) ... nothing was written`、exit 2。pstack 側のファイルは増えず、自作の内容も不変(差分は kirocrew 自身のログ類のみ)。

## 3. 同梱スクリプトのハッシュ: 通過
- rules/scripts-allow.json の全 66 ファイルを `git hash-object generated/<path>` と比較 -> 全件 ok、MISMATCH 0。
- 改ざん: リポジトリを /tmp に複製し log.sh に 1 文字追加。`generate --check` -> `STOP generated-drift: ... differs from release.json`。`sync --check` -> `generated-drift (+0 ~1 -0)`。その複製から install -> `STOP validation-failure: size mismatch (1378 != 1377)`、exit 3、何も書かれず。

## 4. 参照とCursor固有物: 通過(注あり)
- 自作スクリプトで generated/skills の全 md から `$name` と `../name/SKILL.md` を抽出 -> 61 スキル中、未解決 0。(`**name**` 形式の強調参照は対象外。)
- grep(composer / gpt-5 / claude-* / -fast / gemini / cursor):
  - モデル名は setup-pstack/SKILL.md のみ(claude-opus-5.5, gpt-5.6-sol, grok-4.7, claude-sonnet-5.5)。`kirocrew models --json` の一覧に全て存在。Gemini は「Crew に無い」と明記。
  - `cursor` の残りは生成印 `generated-by ... cursor/plugins@3f7f415a493a`、release.json の出典、ハッシュ固定した上流 watch-pr の bot 名 `cursor` と GraphQL の endCursor、bun.lock のパッケージ名のみ。Cursor 固有の機能名やモデル名は無い。

## 5. $poteto-mode の実行: 未検証
- 一時 HOME で `kirocrew chat --no-jail --message '$poteto-mode ...'` を 1 回実行 -> `Sandbox backend unavailable ... already inside a macOS Seatbelt sandbox`(この検証環境が入れ子のサンドボックス内のため)。LLM は呼ばれていない。サンドボックス設定は緩めていない。
- 代わりの静的確認: 保存プロンプト why.md は「Read the file <crew>/skills/pstack/why/SKILL.md in full ... then follow it」で、そのパスは実在。poteto-agent.json の prompt は poteto-mode の SKILL.md を先に読む指示。
- 未確認: 実 Crew が `$poteto-mode` / `/why` を展開してスキル本文が読み込まれる動作。サンドボックス外の端末で `kirocrew chat -m '$poteto-mode ...'` を 1 回試す必要がある。

## 未検証・限界
- 項目5(上記)。
- 実環境の ~/.kiro への install、bun/statechart/ketchup-video の実行(java, ffmpeg 等)は未実行。
- 4 の参照検査は正規表現による。
