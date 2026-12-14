# Contributing to TwinStudio

Thank you for helping improve TwinStudio. This repository is **public**, so please read the rules below before opening a pull request.

## How to contribute

1. **Fork** `PMB-DIY/TwinStudio` to your own GitHub account.
2. Keep your fork's `main` up to date with this repository (GitHub's **Sync fork** button), then create a new branch from the latest `main`.
   Name it after the change, for example `feature/las-colors` or `fix/panorama-rotation`.
3. Make your change. Keep each pull request to one topic.
4. Test it on Windows with `Launch TwinStudio.cmd`: open an E57 and a LAS file, and check the features you touched.
5. Open a **pull request** against `PMB-DIY/TwinStudio` `main`, and fill in the template.
6. The maintainer reviews it. Please reply to comments by pushing new commits to the same branch.
   Only the maintainer merges.

## Rules

- **No client data.** Do not post screenshots, videos or files of client point clouds, photos or drawings, and do not mention client or site names, in pull requests, issues or comments. Use public sample data or synthetic data if you need to show something.
- **No secrets.** Do not commit passwords, API keys, tokens or internal file paths.
- **No data files.** Do not commit `.e57`, `.las`, `.laz` or cache files.
- **Use your GitHub noreply email for commits**, so your personal email address does not become public:
  GitHub → Settings → Emails → turn on "Keep my email addresses private", then
  `git config --global user.email "<ID>+<username>@users.noreply.github.com"`.
- **Keep it light.** TwinStudio must stay fast on large point clouds. Explain any change that adds dependencies or memory use.
- Keep both the Japanese and English UI working when you change UI text.

## License

By contributing, you agree that your contribution is licensed under the [GPL-3.0](LICENSE), the same license as TwinStudio.

---

# TwinStudio への参加方法

このリポジトリは**公開**されています。PR を出す前に、以下を読んでください。

## 手順

1. `PMB-DIY/TwinStudio` を自分のアカウントに **Fork** します。
2. Fork 側の `main` を最新にして（GitHub の **Sync fork**）、そこから新しいブランチを作ります（例: `feature/las-colors`、`fix/panorama-rotation`）。
3. 変更します。1つの PR には1つの内容だけにしてください。
4. Windows で `Launch TwinStudio.cmd` から動かし、E57 と LAS を開いて、変更した機能を確認します。
5. `PMB-DIY/TwinStudio` の `main` に向けて **PR** を出し、テンプレートを埋めます。
6. 管理者がレビューします。指摘には同じブランチに追加コミットして対応してください。マージは管理者だけが行います。

## ルール

- **案件のデータを載せない**: 案件の点群・写真・図面のスクリーンショットや動画、ファイル、顧客名・現場名を、PR・Issue・コメントに載せないでください。見せる必要があるときは、公開サンプルか自作のテストデータを使ってください。
- **秘密情報を入れない**: パスワード、API キー、トークン、社内のファイルパスをコミットしないでください。
- **データファイルを入れない**: `.e57`、`.las`、`.laz`、キャッシュはコミットしないでください。
- **コミットには GitHub の noreply メールを使う**: 個人のメールアドレスが公開されないようにするためです（設定方法は上の英語版を参照）。
- **軽さを保つ**: 大きな点群でも速く動くことが最優先です。依存ライブラリやメモリ使用量が増える変更は、理由を書いてください。
- UI の文言を変えるときは、日本語と英語の両方が動くようにしてください。

## ライセンス

参加いただいた変更は、TwinStudio と同じ [GPL-3.0](LICENSE) で公開されることに同意したものとみなします。
