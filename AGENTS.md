<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->

## PR 提出前のローカルレビュー

すべての PR で、提出前にコーディングエージェントがローカルの作業ツリーでベースブランチとの全差分をレビューする。人・Bot・エージェントによる提出、ドラフト、依存更新、リリース・カナリアも対象とする。自動作成元で実行できない場合は、担当者がローカルレビューを手配する。

要修正の指摘を解消し、最終差分を再レビューしてから提出する。新しいコミットを push した場合やベースブランチを変更した場合は再レビューし、本文の記録を更新する。テストや GitHub 上のレビューは別途、既存の要件に従う。

PR 本文には確認内容と指摘への対応を記載し、次の形式の行を1つ添える。SHA は `git rev-parse HEAD` の完全な値を使い、プレースホルダーは実際の値に置き換える。

```text
Local-Agent-Review: PASS <head SHA> <base branch> by <agent name>
```

<!-- startsida:begin -->
<!-- startsida:sha256 d3840a8283eae0b8833285c560a0d8c197450ccb016e5ece8efb42f117db08dc -->

## TrainLCD 共通の調査方針

要望に直結する箇所だけを調べ、既存の構造や設計意図を把握せずに設計・実装することを禁止します。Issue の下書き・改訂にも適用します。

案を書く前に以下を調べ、コミット・コード・テストを根拠に作業スレッドに記録します。

- 入出力、各層の責務、状態の更新、他リポジトリを含む直接・間接の利用先
- 仕様と実装の差、導入時の Issue・PR、例外処理の理由、仮説に反する事例
- 既存値・算出可能な値・不足する情報の区別、新設時は再利用や拡張で足りない理由
- 変更・維持する動作と、正常時・境界・欠損・失敗時の検証方法

検索結果だけで機能の有無を決めません。前提が不明な場合や崩れた場合は、依存する提案・起票・実装を止めて再調査します。

## Issue と PR の担当者

Issue や PR の Assignee は、利用者や対象リポジトリから別の指定がない限り、`@TinyKitten` とします。

<!-- startsida:end -->
