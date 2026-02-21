# AI Chat Navigator（Chrome 扩展）

![AI Chat Navigator](icons/icon128.png)

[English](../README.md) | **简体中文**

> 在 Gemini、ChatGPT、Claude、AI Studio、Kimi、DeepSeek、豆包、千问中快速导航你的聊天历史记录。

---

## 使用方式

### 安装（开发者模式）
1. 下载或克隆本仓库  
（稳定版：<https://github.com/rojcker/AI-Chat-Navigator-chrome-extention-/releases/tag/v1.0.0>）。
2. 打开 Chrome，进入 `chrome://extensions/`。
3. 打开右上角 **开发者模式**。
4. 点击 **加载已解压的扩展程序（Load unpacked）**。
5. 选择本项目目录（包含 `manifest.json` 的文件夹）。

### 运行
1. 打开任意支持的聊天站点：
   - `https://gemini.google.com/`
   - `https://chatgpt.com/`
   - `https://chat.openai.com/`
   - `https://claude.ai/`
   - `https://aistudio.google.com/`
   - `https://kimi.moonshot.cn/`
   - `https://chat.deepseek.com/`
   - `https://www.doubao.com/`
   - `https://tongyi.aliyun.com/` 或 `https://chat.qwen.ai/`
2. 进入任意对话页面。
3. 右侧会自动出现 `History` 面板。
4. 点击任意历史条目可跳转到对应消息。

### 更新扩展
- 代码更新后，回到 `chrome://extensions/`，点击该扩展的 **重新加载（Reload）**。

---

## 功能

### 1) 历史侧栏
- 提取当前对话中的用户提问。
- 显示提问摘要和总数量。
- 支持快速跳转到原消息。

### 2) 滚动联动高亮
- 随滚动追踪当前阅读位置。
- 在侧栏高亮最接近的消息。

### 3) 收藏与面板控制
- 重要提问可加星标（本地存储）。
- 支持折叠/展开。
- 支持拖动位置。
- 支持左下角缩放。
- 点击 `History` 标题可切换主题色。

![AI Chat Navigator 预览](image1.png)

---
