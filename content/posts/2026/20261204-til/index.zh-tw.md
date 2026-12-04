---
title: "Til"
date: 2026-12-04T21:23:22+08:00
menu:
  sidebar:
    name: "Til"
    identifier: til-recent-20261204
    weight: 10
tags:
  [
    "Links",
    "Bookmark",
    "Algorithm",
    "Browser",
    "Extension",
    "AWS",
    "Agent",
    "Android",
    "Linux",
    "Docker",
    "Self-Hosted",
    "Subtitle",
    "Image Generation",
    "macOS",
    "Windows",
    "Git",
    "Rust",
    "GPUI",
    "3D",
    "Blender",
    "MCP",
    "Skill",
    "Sourcetree",
  ]
categories:
  [
    "Links",
    "Bookmark",
    "Algorithm",
    "Browser",
    "Extension",
    "AWS",
    "Agent",
    "Android",
    "Linux",
    "Docker",
    "Self-Hosted",
    "Subtitle",
    "Image Generation",
    "macOS",
    "Windows",
    "Git",
    "Rust",
    "GPUI",
    "3D",
    "Blender",
    "MCP",
    "Skill",
    "Sourcetree",
  ]
---

- **Article**
  - [Optimising the Rail Cube](https://owenlacey.dev/railcube-optimisation/post) ([source](https://github.com/owen-lacey/railcube-optimisation))
- **Browser Extension**
  - [Loca 物流匯入](https://chromewebstore.google.com/detail/loca-%E7%89%A9%E6%B5%81%E5%8C%AF%E5%85%A5/niapmhnljcjpeeehfpjeefjcejaienee)
- **Github**
  - [AWS Emulator is a local emulator of the AWS APIs.](https://github.com/aws/aws-emulator)
  - [Cua Spaces: your computers, shared by your team and its agents. This repository also holds Cua Driver for desktop automation, Lume for local VMs, CUA-S1 decision models and Cua Bench for evaluating computer-use agents.](https://github.com/trycua/cua)
  - [Podroid: A rootless Android app that boots Alpine Linux: run containers (Podman/Docker/LXC) and GUI desktop apps.](https://github.com/ExTV/Podroid)
  - [13ft: A site similar to 12ft.io but is self hosted and works with websites that 12ft.io doesn't work with.](https://github.com/wasi-master/13ft)
  - [Tomoru: Live bilingual subtitles for anything your computer plays: videos, streams, games and meetings. Windows, macOS and Linux, running locally or in the cloud.](https://github.com/ACAne0320/Tomoru)
  - [Lanpose: generates images of the community whale-girl Dafeiyu from pose sketches and costumes, and installs into DeepSeek Harness.](https://github.com/wzc520pyfm/gen-ai-pose-image)
  - [kiri: Small, fast containers on macOS, Windows and Linux, plus free public links to share what you're running.](https://github.com/libracoder/kiri)
  - [basket: A native macOS app that replaces OrbStack with Apple's container, built around memory and disk use.](https://github.com/Kilerd/basket)
  - [gitcraft: A visual git client, simple to use yet powerful. Light, fast and debloated.](https://github.com/Vancete/gitcraft)
  - [rgitui: A GPU-accelerated desktop Git client built in Rust with GPUI](https://github.com/noahbclarkson/rgitui)
  - [mergeon: Fast, GPU-accelerated cross-platform desktop Git client written in Rust with GPUI](https://github.com/Spilveru/mergeon)
  - [forma: A 1.2 MB pure-Rust rewrite of headless Blender built for AI agents — 3D B-rep modeling engine, CLI, and MCP server](https://github.com/wrong-nebula/forma)
- **Skill**
  - [rust-anything: Rewrite your app in Rust, piece by piece, checked against the original at every step. Works with TypeScript, JavaScript, Python, Go, Ruby, Java, C, PHP, C#, Kotlin, PowerShell and Swift.](https://github.com/erkamyaman/rust-anything)
  - [fast-anything: Don't rewrite it in Rust. Rewrite the 5% that's slow: profile your app, port the hot functions with your coding agent, prove they behave the same. Python, JS/TS, Ruby, Java, Kotlin, Go, PHP, C/C++, C#, R.](https://github.com/EL4CTEO/fast-anything)

---

## Rust 桌面版 Git 客戶端與 Sourcetree 比較報告

如果以**日常開發取代 Sourcetree 的成熟度與流暢度**為考量，首選 **[rgitui](https://github.com/noahbclarkson/rgitui)**，其次是 **[Mergeon](https://news.ycombinator.com/item?id=50637887)**；至於 **[gitcraft](https://github.com/Vancete/gitcraft)** 則適合喜歡極簡工具或高度依賴自訂 Git CLI 環境的開發者。

Sourcetree 屬於傳統原生 GUI（macOS 用 Cocoa / Windows 用 WPF），功能極為完整但大型專案容易卡頓、吃記憶體；而這三款 Rust 工具都主打**原生編譯、低記憶體佔用與 GPU 加速渲染**，但在設計哲學上有明顯差異。

---

## 總體規格與體驗對比

| 比較維度           | **Sourcetree** (基準)                       | **rgitui**                                         | **Mergeon**                                     | **gitcraft**                          |
| :----------------- | :------------------------------------------ | :------------------------------------------------- | :---------------------------------------------- | :------------------------------------ |
| **技術棧**         | Objective-C / C# (.NET)                     | **Rust + GPUI**                                    | **Rust + GPUI**                                 | **Rust + egui**                       |
| **介面風格**       | 傳統系統原生視窗，按鈕與選單較多            | 現代緊湊極簡風（Zed 編輯器質感），鍵盤友善         | 經典三欄式（左側樹狀、中間圖譜、右側 Diff）     | 輕量即時模式（Immediate-mode）工具感  |
| **底層執行方式**   | 內嵌 Git / 系統 Git 混合                    | 原生 Rust 實作（部分呼叫 Git）                     | 原生 Rust 實作                                  | **直接驅動系統安裝的 `git` CLI**      |
| **效能與記憶體**   | 開啟大型 Repo 較慢，記憶體佔用高            | 極快，GPU 渲染捲動超滑順，低 RAM                   | 極快，GPU 渲染，專注於平滑圖譜捲動              | 啟動瞬間完成，體積最小、零多餘負擔    |
| **進階功能完整度** | ⭐⭐⭐⭐⭐（Git Flow、Submodule、LFS 全包） | ⭐⭐⭐⭐（含 Bisect、Reflog、Worktree、AI Commit） | ⭐⭐⭐（含 3-way 衝突解決、Interactive Rebase） | ⭐⭐（專注核心分支、Worktree 與圖譜） |
| **跨平台支援**     | macOS / Windows（無 Linux）                 | Windows / macOS / Linux                            | Windows / macOS / Linux                         | Windows / macOS / Linux               |

---

## 與 Sourcetree 的核心差異解析

### 1. 操作手感與效能（最大痛點解決）

Sourcetree 在切換大型專案或捲動上萬筆 Commit 歷史時常有明顯延遲。**rgitui** 與 **Mergeon** 因為採用 Zed 團隊開發的 **GPUI**，將整個視窗交給 GPU 繪製，在縮放分支圖譜（Commit Graph）與檢視大型 Diff 時的幀率遠勝 Sourcetree，記憶體佔用通常只有 Sourcetree 的幾分之一。

### 2. 對系統 Git 環境的相容性

Sourcetree 偶爾會因為內建 Git 版本與你終端機的 SSH Key、GPG 簽章或 Husky Hooks 設定不同步而報錯。**gitcraft** 在設計上刻意「只當 CLI 的視覺化外殼」，所有操作都是直接呼叫你電腦裡裝好的 `git` 指令，因此只要終端機能 Push，它就一定能動，完全不會有環境衝突。

### 3. 特色功能取捨與缺點提醒

- **選 rgitui**：它是目前這波 Rust GPUI 客戶端中功能最齊全的，除了能完全對應 Sourcetree 的 Stash、Submodule、Worktree、Blame 與 Reflog 操作外，還內建了多專案分頁（Multi-repo tabs）與 Gemini AI 自動產生 Commit 訊息。
- **選 Mergeon**：如果你的工作流高度依賴 Sourcetree 裡的「互動式 Rebase（Interactive Rebase）」和「三向合併衝突解決器（3-way Merge Tool）」，Mergeon 把這兩塊做得很直覺，介面配置也最接近傳統 Source Control 的視覺習慣。
- **缺點提醒**：這三款都是非常新的開源專案（皆處於早期活躍開發階段），不像 Sourcetree 內建完整的 **Git Flow 精靈** 或 **Git LFS 圖形化管理**，若團隊重度依賴這些企業級舊功能，現階段仍無法 100% 替換。
