/* ============================================================
  AI Chat Navigator – 聊天记录目录
  支持: Gemini, ChatGPT, Claude, AI Studio, Kimi, DeepSeek, 豆包, 千问
  ============================================================ */

(function () {
  "use strict";

  // ── 站点适配配置 ──────────────────────────────────────────
  const SITE_CONFIGS = {
    gemini: {
      hosts: ["gemini.google.com"],
      // 用户消息容器
      userMsgSelector: ".query-content, .user-query, [data-message-author-role='user'], message-content.model-prompt-content",
      // 用于获取文本的内部选择器（如果需要进一步缩小范围）
      textSelector: ".query-text, .message-text, p",
      // 聊天容器（用于监听变化）
      chatContainerSelector: ".conversation-container, .chat-history, main",
    },
    chatgpt: {
      hosts: ["chatgpt.com"],
      userMsgSelector: "[data-message-author-role='user']",
      textSelector: ".whitespace-pre-wrap, p",
      chatContainerSelector: "main",
    },
    chatgpt_old: {
      hosts: ["chat.openai.com"],
      userMsgSelector: "[data-message-author-role='user']",
      textSelector: ".whitespace-pre-wrap, p",
      chatContainerSelector: "main",
    },
    claude: {
      hosts: ["claude.ai"],
      userMsgSelector: "[data-is-human-message='true'], .human-message, div.font-user-message",
      textSelector: "p, .whitespace-pre-wrap",
      chatContainerSelector: "main, .chat-container",
    },
    aistudio: {
      hosts: ["aistudio.google.com"],
      userMsgSelector: ".user-chunk, .user-message, [data-message-author-role='user']",
      textSelector: "p, .message-text",
      chatContainerSelector: "main, .chat-container",
    },
    kimi: {
      hosts: ["kimi.moonshot.cn", "kimi.com", "www.kimi.com"],
      userMsgSelector: "[data-message-author-role='user'], [data-role='user'], .user-message, .message.user, [class*='user-message'], [class*='human-message']",
      textSelector: ".message-content, .markdown, .whitespace-pre-wrap, p",
      chatContainerSelector: "main, .chat-container, [class*='conversation'], [class*='chat']",
    },
    deepseek: {
      hosts: ["chat.deepseek.com", "deepseek.com", "www.deepseek.com"],
      userMsgSelector: "[data-message-author-role='user'], [data-role='user'], .user-message, .message.user, [class*='user-message'], [class*='human-message']",
      textSelector: ".message-content, .markdown, .whitespace-pre-wrap, p",
      chatContainerSelector: "main, .chat-container, [class*='conversation'], [class*='chat']",
    },
    doubao: {
      hosts: ["doubao.com", "www.doubao.com"],
      userMsgSelector: "[data-message-author-role='user'], [data-role='user'], .user-message, .message.user, [class*='user-message'], [class*='human-message']",
      textSelector: ".message-content, .markdown, .whitespace-pre-wrap, p",
      chatContainerSelector: "main, .chat-container, [class*='conversation'], [class*='chat']",
    },
    qianwen: {
      hosts: ["tongyi.aliyun.com", "qwen.ai", "www.qwen.ai", "chat.qwen.ai"],
      userMsgSelector: "[data-message-author-role='user'], [data-role='user'], .user-message, .message.user, [class*='user-message'], [class*='human-message']",
      textSelector: ".message-content, .markdown, .whitespace-pre-wrap, p",
      chatContainerSelector: "main, .chat-container, [class*='conversation'], [class*='chat']",
    },
  };

  // ── 检测当前站点 ──────────────────────────────────────────
  function detectSite() {
    const hostname = location.hostname;
    for (const [key, cfg] of Object.entries(SITE_CONFIGS)) {
      const hosts = Array.isArray(cfg.hosts)
        ? cfg.hosts
        : cfg.host
          ? [cfg.host]
          : [];
      if (hosts.some((host) => hostname === host || hostname.includes(host))) {
        return { key, ...cfg };
      }
    }
    return null;
  }

  const site = detectSite();
  if (!site) return; // 不是目标站点，直接退出

  // ── 全局状态 ──────────────────────────────────────────────
  let tocPanel = null;
  let tocList = null;
  let isCollapsed = false;
  let markedItems = new Set();
  let lastQuestionCount = 0;
  let titleColorIndex = 0;

  function getMarkStorageKey() {
    return `ai-chat-toc:marks:${site.key}:${location.pathname}`;
  }

  function loadMarkedItems() {
    try {
      const raw = localStorage.getItem(getMarkStorageKey());
      if (!raw) {
        markedItems = new Set();
        return;
      }
      const items = JSON.parse(raw);
      markedItems = new Set(Array.isArray(items) ? items : []);
    } catch (e) {
      markedItems = new Set();
    }
  }

  function saveMarkedItems() {
    try {
      localStorage.setItem(getMarkStorageKey(), JSON.stringify(Array.from(markedItems)));
    } catch (e) {
      // 忽略存储异常
    }
  }

  function getThemeStorageKey() {
    return `ai-chat-toc:theme:${site.key}`;
  }

  function loadThemeIndex() {
    try {
      const raw = localStorage.getItem(getThemeStorageKey());
      const parsed = Number(raw);
      if (Number.isInteger(parsed) && parsed >= 0 && parsed < TITLE_COLORS.length) {
        titleColorIndex = parsed;
      } else {
        titleColorIndex = 0;
      }
    } catch (e) {
      titleColorIndex = 0;
    }
  }

  function saveThemeIndex() {
    try {
      localStorage.setItem(getThemeStorageKey(), String(titleColorIndex));
    } catch (e) {
      // 忽略存储异常
    }
  }

  function applyTheme(index) {
    const titleEl = tocPanel?.querySelector('.ai-toc-title');
    const headerEl = tocPanel?.querySelector('.ai-toc-header');
    if (!titleEl || !headerEl) return;
    titleEl.style.color = TITLE_COLORS[index];
    tocPanel.style.background = PANEL_BG_COLORS[index];
    tocPanel.style.borderColor = BORDER_COLORS[index];
    headerEl.style.background = PANEL_BG_COLORS[index];
  }

  // ── 创建目录面板 ──────────────────────────────────────────
  function createTocPanel() {
    if (document.getElementById("ai-chat-toc-panel")) return;

    const panel = document.createElement("div");
    panel.id = "ai-chat-toc-panel";
    panel.innerHTML = `
      <div class="ai-toc-resize-handle" id="ai-toc-resize-handle"></div>
      <div class="ai-toc-header">
        <span class="ai-toc-title">History</span>
        <div class="ai-toc-actions">
          <button class="ai-toc-btn ai-toc-toggle" title="折叠/展开">◁</button>
        </div>
      </div>
      <div class="ai-toc-body">
        <ul class="ai-toc-list" id="ai-toc-list"></ul>
        <div class="ai-toc-empty">暂无聊天记录</div>
      </div>
    `;

    document.body.appendChild(panel);
    tocPanel = panel;
    tocList = panel.querySelector("#ai-toc-list");

    loadMarkedItems();
    loadThemeIndex();
    applyTheme(titleColorIndex);

    // 事件绑定
    panel.querySelector(".ai-toc-toggle").addEventListener("click", toggleCollapse);

    // 点击 History 切换颜色
    const titleEl = panel.querySelector(".ai-toc-title");
    titleEl.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleTitleColor();
    });

    // 拖动面板
    setupDrag(panel);

    // 初始化扫描
    setTimeout(() => scanQuestions(), 1000);
  }

  // ── 折叠/展开 ────────────────────────────────────────────
  function toggleCollapse() {
    const panelRect = tocPanel.getBoundingClientRect();
    const btn = tocPanel.querySelector('.ai-toc-toggle');
    const btnRectBefore = btn.getBoundingClientRect();
    const anchorX = btnRectBefore.left + btnRectBefore.width / 2;

    // 统一改为 left/top 定位，避免 right/transform 参与计算导致漂移
    tocPanel.style.right = 'auto';
    tocPanel.style.transform = 'none';
    tocPanel.style.left = panelRect.left + 'px';
    tocPanel.style.top = panelRect.top + 'px';

    if (!isCollapsed) {
      const computedWidth = parseFloat(getComputedStyle(tocPanel).width) || 180;
      tocPanel._savedWidth = computedWidth;
      tocPanel._savedHeight = tocPanel.style.height || '';
      tocPanel._savedMaxHeight = tocPanel.style.maxHeight || '';

      const collapsedW = 36;
      tocPanel.classList.add('collapsed');
      isCollapsed = true;
      btn.textContent = '▷';

      tocPanel.style.width = collapsedW + 'px';
      tocPanel.style.minWidth = collapsedW + 'px';
      tocPanel.style.height = 'auto';
      tocPanel.style.maxHeight = 'none';
      tocPanel.style.minHeight = '0';
    } else {
      tocPanel.classList.remove('collapsed');
      isCollapsed = false;
      btn.textContent = '◁';

      const expandedW = tocPanel._savedWidth || 180;
      tocPanel.style.width = expandedW + 'px';
      tocPanel.style.minWidth = '140px';
      tocPanel.style.height = tocPanel._savedHeight;
      tocPanel.style.maxHeight = tocPanel._savedMaxHeight;
      tocPanel.style.minHeight = '80px';
    }

    // 关键：按按钮中心点回算位置，保证图标不漂移
    const btnRectAfter = btn.getBoundingClientRect();
    const afterCenterX = btnRectAfter.left + btnRectAfter.width / 2;
    const deltaX = anchorX - afterCenterX;
    const currentLeft = parseFloat(tocPanel.style.left) || 0;
    const panelWidth = tocPanel.getBoundingClientRect().width;
    const correctedLeft = clamp(currentLeft + deltaX, 0, window.innerWidth - panelWidth);
    tocPanel.style.left = correctedLeft + 'px';
  }

  // ── 拖动 & 缩放（统一管理） ───────────────────────────────
  function setupDrag(panel) {
    let mode = null; // 'move' | 'resize'
    let pointerId = null;
    let rafId = null;
    let pendingClientX = 0;
    let pendingClientY = 0;

    let startPointerX = 0;
    let startPointerY = 0;
    let startLeft = 0;
    let startTop = 0;
    let startWidth = 0;
    let startHeight = 0;

    // resize 锚点：固定 top/right，只改变 left/bottom
    let anchorTop = 0;
    let anchorRight = 0;
    let handleOffsetX = 0;
    let handleOffsetY = 0;
    let handleWidth = 14;
    let handleHeight = 14;

    const header = panel.querySelector('.ai-toc-header');
    const resizeHandle = panel.querySelector('#ai-toc-resize-handle');

    function ensureAbsolutePos() {
      if (panel.style.left) return;
      const rect = panel.getBoundingClientRect();
      panel.style.top = rect.top + 'px';
      panel.style.left = rect.left + 'px';
      panel.style.right = 'auto';
      panel.style.transform = 'none';
    }

    function beginInteraction(e, m) {
      if (m === 'move' && (e.target.closest('.ai-toc-btn') || e.target.closest('.ai-toc-title'))) return;
      ensureAbsolutePos();

      mode = m;
      pointerId = e.pointerId;

      const rect = panel.getBoundingClientRect();
      startPointerX = e.clientX;
      startPointerY = e.clientY;
      startLeft = rect.left;
      startTop = rect.top;
      startWidth = rect.width;
      startHeight = rect.height;

      if (m === 'resize') {
        const handleRect = resizeHandle.getBoundingClientRect();
        handleOffsetX = e.clientX - handleRect.left;
        handleOffsetY = e.clientY - handleRect.top;
        handleWidth = handleRect.width || 14;
        handleHeight = handleRect.height || 14;
        anchorTop = rect.top;
        anchorRight = rect.right;
      }

      pendingClientX = e.clientX;
      pendingClientY = e.clientY;
      panel.classList.add('dragging');
      document.body.style.userSelect = 'none';

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerup', endInteraction);
      window.addEventListener('pointercancel', endInteraction);

      if (typeof panel.setPointerCapture === 'function') {
        try { panel.setPointerCapture(pointerId); } catch (_) {}
      }

      e.preventDefault();
    }

    function onPointerMove(e) {
      if (e.pointerId !== pointerId || !mode) return;
      pendingClientX = e.clientX;
      pendingClientY = e.clientY;

      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        applyPointer();
      });
    }

    function applyPointer() {
      if (!mode) return;

      const dx = pendingClientX - startPointerX;
      const dy = pendingClientY - startPointerY;

      if (mode === 'move') {
        const panelW = panel.getBoundingClientRect().width;
        const panelH = panel.getBoundingClientRect().height;

        const maxLeft = Math.max(0, window.innerWidth - panelW);
        const maxTop = Math.max(0, window.innerHeight - panelH);

        let x = clamp(startLeft + dx, 0, maxLeft);
        const y = clamp(startTop + dy, 0, maxTop);

        // 右边缘轻吸附
        if (x + panelW > window.innerWidth - 16) {
          x = maxLeft;
        }

        panel.style.left = x + 'px';
        panel.style.top = y + 'px';
      } else if (mode === 'resize') {
        // 目标手柄位置（保持按下时手柄内偏移）
        const targetHandleLeft = pendingClientX - handleOffsetX;
        const targetHandleTop = pendingClientY - handleOffsetY;

        // 左下角缩放：top/right 固定，left/bottom 变化
        const desiredWidth = anchorRight - targetHandleLeft;
        const desiredHeight = targetHandleTop - anchorTop + handleHeight;

        const maxWidth = Math.max(140, Math.min(500, anchorRight));
        const maxHeight = Math.max(80, window.innerHeight - anchorTop - 4);
        const newW = clamp(desiredWidth, 140, maxWidth);
        const newH = clamp(desiredHeight, 80, maxHeight);

        panel.style.left = (anchorRight - newW) + 'px';
        panel.style.top = anchorTop + 'px';
        panel.style.width = newW + 'px';
        panel.style.height = newH + 'px';
        panel.style.maxHeight = 'none';
      }
    }

    function endInteraction(e) {
      if (e && pointerId !== null && e.pointerId !== pointerId) return;

      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }

      mode = null;
      pointerId = null;
      mode = null;
      panel.classList.remove('dragging');
      document.body.style.userSelect = '';

      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endInteraction);
      window.removeEventListener('pointercancel', endInteraction);
    }

    header.addEventListener('pointerdown', (e) => beginInteraction(e, 'move'));
    resizeHandle.addEventListener('pointerdown', (e) => beginInteraction(e, 'resize'));
  }

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  // ── 点击 History 切换颜色 ─────────────────────────────────
  const TITLE_COLORS = ['#cba6f7', '#89b4fa', '#a6e3a1', '#f9e2af', '#f38ba8', '#fab387', '#94e2d5'];
  const PANEL_BG_COLORS = [
    'rgba(203,166,247,0.08)', 'rgba(137,180,250,0.08)', 'rgba(166,227,161,0.08)',
    'rgba(249,226,175,0.08)', 'rgba(243,139,168,0.08)', 'rgba(250,179,135,0.08)', 'rgba(148,226,213,0.08)'
  ];
  const BORDER_COLORS = [
    'rgba(203,166,247,0.25)', 'rgba(137,180,250,0.25)', 'rgba(166,227,161,0.25)',
    'rgba(249,226,175,0.25)', 'rgba(243,139,168,0.25)', 'rgba(250,179,135,0.25)', 'rgba(148,226,213,0.25)'
  ];

  function toggleTitleColor() {
    titleColorIndex = (titleColorIndex + 1) % TITLE_COLORS.length;
    applyTheme(titleColorIndex);
    saveThemeIndex();
  }

  // ── 扫描用户问题 ─────────────────────────────────────────
  function scanQuestions() {
    const userMessages = resolveUserMessages();
    buildTocList(userMessages);
  }

  function resolveUserMessages() {
    // 多重选择器 + 深层根节点（含 open shadow root）
    const allSelectors = site.userMsgSelector.split(",").map((s) => s.trim()).filter(Boolean);
    let userMessages = collectMessagesBySelectors(allSelectors);

    // Gemini 备用策略：查找带有特定属性或结构的元素
    if (userMessages.length === 0 && site.key === "gemini") {
      userMessages = findGeminiUserMessages();
    }

    // ChatGPT 备用策略
    if (userMessages.length === 0 && (site.key === "chatgpt" || site.key === "chatgpt_old")) {
      userMessages = findChatGPTUserMessages();
    }

    // Claude 备用策略
    if (userMessages.length === 0 && site.key === "claude") {
      userMessages = findClaudeUserMessages();
    }

    // Kimi 备用策略
    if (userMessages.length === 0 && site.key === "kimi") {
      userMessages = findKimiUserMessages();
    }

    // DeepSeek 备用策略
    if (userMessages.length === 0 && site.key === "deepseek") {
      userMessages = findDeepSeekUserMessages();
    }

    // 豆包 备用策略
    if (userMessages.length === 0 && site.key === "doubao") {
      userMessages = findDoubaoUserMessages();
    }

    // 千问 备用策略
    if (userMessages.length === 0 && site.key === "qianwen") {
      userMessages = findQianwenUserMessages();
    }

    // 通用备用策略
    if (userMessages.length === 0) {
      userMessages = findGenericUserMessages();
    }

    // 最后保底：从对话块中提取（即使没有明确 user 标记）
    if (userMessages.length === 0) {
      userMessages = findConversationBlocksFallback();
    }

    return userMessages;
  }

  // ── 站点特定的备用查找方法 ────────────────────────────────
  function findGeminiUserMessages() {
    const results = [];
    // Gemini 可能使用 turn 结构
    const turns = document.querySelectorAll(
      "model-response, .conversation-turn, [class*='turn'], [class*='query'], [class*='prompt'], [class*='user']"
    );
    turns.forEach((turn) => {
      const text = turn.textContent?.trim();
      if (text && text.length > 0 && text.length < 2000) {
        // 检查是否是用户消息而非AI回复
        if (
          turn.classList.toString().match(/user|query|prompt|human/i) ||
          turn.getAttribute("data-message-author-role") === "user"
        ) {
          results.push(turn);
        }
      }
    });
    return results;
  }

  function findChatGPTUserMessages() {
    const results = [];
    // ChatGPT 使用 article 元素或特定 div 结构
    const articles = document.querySelectorAll("article, [data-testid*='user'], div[class*='user']");
    articles.forEach((el) => {
      if (
        el.getAttribute("data-message-author-role") === "user" ||
        el.querySelector("[data-message-author-role='user']")
      ) {
        results.push(el);
      }
    });
    return results;
  }

  function findKimiUserMessages() {
    return collectMessagesBySelectors([
      "[data-role='user']",
      "[data-message-author-role='user']",
      ".user-message",
      ".message.user",
      "[class*='user-message']",
      "[class*='human-message']",
      "[class*='question']"
    ]);
  }

  function findDeepSeekUserMessages() {
    return collectMessagesBySelectors([
      "[data-role='user']",
      "[data-message-author-role='user']",
      ".user-message",
      ".message.user",
      "[class*='user-message']",
      "[class*='human-message']",
      "[class*='question']"
    ]);
  }

  function findDoubaoUserMessages() {
    return collectMessagesBySelectors([
      "[data-role='user']",
      "[data-message-author-role='user']",
      ".user-message",
      ".message.user",
      "[class*='user-message']",
      "[class*='human-message']",
      "[class*='question']"
    ]);
  }

  function findQianwenUserMessages() {
    return collectMessagesBySelectors([
      "[data-role='user']",
      "[data-message-author-role='user']",
      ".user-message",
      ".message.user",
      "[class*='user-message']",
      "[class*='human-message']",
      "[class*='question']"
    ]);
  }

  function findClaudeUserMessages() {
    const results = [];
    const msgs = document.querySelectorAll(
      "[class*='human'], [class*='user'], [data-is-human='true']"
    );
    msgs.forEach((el) => results.push(el));
    return results;
  }

  function findGenericUserMessages() {
    // 通用策略：多特征查询 + 过滤
    return collectMessagesBySelectors([
      "[data-message-author-role='user']",
      "[data-role='user']",
      "[data-author='user']",
      "[data-is-human-message='true']",
      "[class*='user-message']",
      "[class*='human-message']",
      "[class*='user_message']",
      "[class*='human_message']",
      "[class*='query']",
      "[class*='prompt']",
      "[class*='question']"
    ]);
  }

  function collectMessagesBySelectors(selectors) {
    const roots = getSearchRoots();
    const seen = new Set();
    const results = [];

    selectors.forEach((sel) => {
      roots.forEach((root) => {
        try {
          const nodes = root.querySelectorAll(sel);
          nodes.forEach((el) => {
            if (seen.has(el)) return;
            if (!isLikelyUserMessageElement(el)) return;
            seen.add(el);
            results.push(el);
          });
        } catch (e) {
          // 忽略无效选择器
        }
      });
    });

    return results;
  }

  function findConversationBlocksFallback() {
    const roots = getSearchRoots();
    const selectors = [
      "[data-message-author-role]",
      "[data-role]",
      "[class*='message']",
      "[class*='chat-item']",
      "[class*='conversation-item']",
      "[class*='turn']",
      "[class*='bubble']",
      "article",
      "[role='listitem']"
    ];

    const seen = new Set();
    const candidates = [];

    selectors.forEach((sel) => {
      roots.forEach((root) => {
        try {
          const nodes = root.querySelectorAll(sel);
          nodes.forEach((el) => {
            if (seen.has(el)) return;
            if (!isUsableConversationBlock(el)) return;
            seen.add(el);
            candidates.push(el);
          });
        } catch (e) {
          // 忽略无效选择器
        }
      });
    });

    if (candidates.length === 0) return [];

    // 优先保留“像用户消息”的元素
    const userLike = candidates.filter((el) => isLikelyUserMessageElement(el));
    if (userLike.length > 0) return dedupeByText(userLike);

    // 没有 user 标记时，退化为通用对话块
    return dedupeByText(candidates);
  }

  function isUsableConversationBlock(el) {
    if (!el || typeof el.getBoundingClientRect !== 'function') return false;

    const classIdText = `${el.className || ""} ${el.id || ""}`.toLowerCase();
    if (/(sidebar|toolbar|header|footer|menu|nav|search|input|editor|composer)/i.test(classIdText)) {
      return false;
    }

    // 排除输入区
    if (
      el.matches("textarea, input, [contenteditable='true']") ||
      el.querySelector("textarea, input, [contenteditable='true']")
    ) {
      return false;
    }

    // 排除过大的容器（通常是整段列表/主容器）
    const nestedMsgCount = el.querySelectorAll("[data-message-author-role], [data-role], [class*='message'], article").length;
    if (nestedMsgCount > 20) return false;

    const rect = el.getBoundingClientRect();
    if (rect.width < 80 || rect.height < 14) return false;

    const text = (el.innerText || el.textContent || "").trim();
    if (!text || text.length < 2 || text.length > 3000) return false;

    return true;
  }

  function dedupeByText(elements) {
    const seen = new Set();
    const result = [];
    elements.forEach((el) => {
      const text = normalizeText(extractText(el));
      if (!text || text.length < 2) return;
      if (seen.has(text)) return;
      seen.add(text);
      result.push(el);
    });
    return result;
  }

  function normalizeText(text) {
    return (text || "").replace(/\s+/g, " ").trim();
  }

  function getSearchRoots() {
    const roots = [document];
    const queue = [document.documentElement];
    while (queue.length) {
      const el = queue.shift();
      if (!el) continue;
      if (el.shadowRoot) {
        roots.push(el.shadowRoot);
        queue.push(...Array.from(el.shadowRoot.children));
      }
      queue.push(...Array.from(el.children || []));
    }
    return roots;
  }

  function isLikelyUserMessageElement(el) {
    if (!el) return false;

    // 排除输入区
    if (
      el.matches("textarea, input, [contenteditable='true']") ||
      el.querySelector("textarea, input, [contenteditable='true']")
    ) {
      return false;
    }

    const authorRole =
      el.getAttribute("data-message-author-role") ||
      el.getAttribute("data-role") ||
      el.getAttribute("data-author");
    if (authorRole && /user|human|me|self|我|用户/i.test(authorRole)) {
      return true;
    }

    const classIdText = `${el.className || ""} ${el.id || ""}`.toLowerCase();
    const hasUserHint = /(user|human|question|prompt|query|self|me|你说|提问)/i.test(classIdText);
    const hasAssistantHint = /(assistant|model|bot|ai|answer|response|回复)/i.test(classIdText);

    if (!hasUserHint && hasAssistantHint) {
      return false;
    }

    const text = extractText(el);
    if (!text || text.length < 2) return false;

    return hasUserHint || !hasAssistantHint;
  }

  // ── 从元素中提取文本 ─────────────────────────────────────
  function extractText(el) {
    const textSelectors = site.textSelector.split(",").map((s) => s.trim());
    for (const sel of textSelectors) {
      try {
        const inner = el.querySelector(sel);
        if (inner) {
          let text = inner.textContent.trim();
          text = text.replace(/^(You said|You wrote|你说了?|You)\s*/i, "");
          return text;
        }
      } catch (e) {
        // 忽略
      }
    }
    // 回退到直接获取文本
    let text = el.textContent?.trim() || "";
    // 去除页面自带的前缀标签（如 "You said", "你说" 等）
    text = text.replace(/^(You said|You wrote|你说了?|You)\s*/i, "");
    return text;
  }

  // ── 构建目录列表 ─────────────────────────────────────────
  function buildTocList(userMessages) {
    if (!tocList) return;

    const emptyHint = tocPanel.querySelector(".ai-toc-empty");
    tocList.innerHTML = "";

    if (userMessages.length === 0) {
      emptyHint.style.display = "block";
      updateBadge(0);
      return;
    }

    emptyHint.style.display = "none";

    userMessages.forEach((msgEl, index) => {
      const text = extractText(msgEl);
      if (!text) return;

      // 截取前60个字符作为标题
      const title = text.length > 60 ? text.substring(0, 60) + "…" : text;

      const li = document.createElement("li");
      li.className = "ai-toc-item";
      li.setAttribute("data-index", index);
      const markKey = title;
      const isMarked = markedItems.has(markKey);
      li.innerHTML = `
        <span class="ai-toc-text" title="${escapeHtml(text)}">${escapeHtml(title)}</span>
        <button class="ai-toc-star ${isMarked ? 'marked' : ''}" title="标记重要">★</button>
      `;
      if (isMarked) li.classList.add('marked');

      // 点击文本跳转
      li.querySelector('.ai-toc-text').addEventListener("click", (e) => {
        e.stopPropagation();
        scrollToMessage(msgEl, li);
      });

      // 点击星标切换标记
      li.querySelector('.ai-toc-star').addEventListener("click", (e) => {
        e.stopPropagation();
        toggleMark(markKey, li);
      });

      li.addEventListener("click", () => {
        scrollToMessage(msgEl, li);
      });

      tocList.appendChild(li);
    });

    lastQuestionCount = userMessages.length;
    updateBadge(userMessages.length);
  }

  // ── 切换标记 ──────────────────────────────────────────────
  function toggleMark(markKey, li) {
    const star = li.querySelector('.ai-toc-star');
    if (markedItems.has(markKey)) {
      markedItems.delete(markKey);
      li.classList.remove('marked');
      star.classList.remove('marked');
    } else {
      markedItems.add(markKey);
      li.classList.add('marked');
      star.classList.add('marked');
    }
    saveMarkedItems();
  }

  // ── 滚动到指定消息 ───────────────────────────────────────
  function scrollToMessage(el, tocItem) {
    // 高亮目录项
    tocList.querySelectorAll(".ai-toc-item").forEach((item) => {
      item.classList.remove("active");
    });
    tocItem.classList.add("active");

    // 高亮消息元素
    el.classList.add("ai-toc-highlight");
    setTimeout(() => el.classList.remove("ai-toc-highlight"), 2000);

    // 滚动到该位置
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  // ── 更新计数徽章 ─────────────────────────────────────────
  function updateBadge(count) {
    let badge = tocPanel.querySelector(".ai-toc-badge");
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "ai-toc-badge";
      tocPanel.querySelector(".ai-toc-title").appendChild(badge);
    }
    badge.textContent = count;
    badge.style.display = count > 0 ? 'inline' : 'none';
  }

  // ── 工具方法 ──────────────────────────────────────────────
  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  // ── 监听DOM变化自动更新 ───────────────────────────────────
  function observeChat() {
    const containerSelectors = site.chatContainerSelector.split(",").map((s) => s.trim());
    let target = null;

    for (const sel of containerSelectors) {
      try {
        target = document.querySelector(sel);
        if (target) break;
      } catch (e) {
        // 忽略
      }
    }

    if (!target) {
      target = document.body;
    }

    const observer = new MutationObserver(
      debounce(() => {
        scanQuestions();
      }, 800)
    );

    observer.observe(target, {
      childList: true,
      subtree: true,
    });

    // 同时监听 URL 变化（SPA 路由切换新对话）
    let lastUrl = location.href;
    const urlObserver = new MutationObserver(() => {
      if (location.href !== lastUrl) {
        lastUrl = location.href;
        loadMarkedItems();
        setTimeout(() => scanQuestions(), 1500);
      }
    });
    urlObserver.observe(document.body, { childList: true, subtree: true });
  }

  // ── 防抖函数 ──────────────────────────────────────────────
  function debounce(fn, delay) {
    let timer = null;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  // ── 自动高亮当前可见的问题 ────────────────────────────────
  function setupScrollHighlight() {
    const scrollContainer = findScrollContainer();
    if (!scrollContainer) return;

    scrollContainer.addEventListener(
      "scroll",
      debounce(() => {
        highlightVisibleQuestion();
      }, 200)
    );
  }

  function findScrollContainer() {
    // 查找主滚动容器
    const candidates = [
      document.querySelector("main"),
      document.querySelector(".chat-container"),
      document.querySelector("[class*='conversation']"),
      document.querySelector("[class*='chat']"),
    ].filter(Boolean);

    for (const el of candidates) {
      if (el.scrollHeight > el.clientHeight) return el;
    }
    return window;
  }

  function highlightVisibleQuestion() {
    if (!tocList) return;
    const items = tocList.querySelectorAll(".ai-toc-item");
    if (items.length === 0) return;

    // 检查哪个消息当前在视口中（与 scanQuestions 使用同一识别逻辑）
    const userMessages = resolveUserMessages();

    let closestIndex = -1;
    let closestDistance = Infinity;

    userMessages.forEach((el, i) => {
      const rect = el.getBoundingClientRect();
      const distance = Math.abs(rect.top - window.innerHeight / 3);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = i;
      }
    });

    if (closestIndex >= 0 && closestIndex < items.length) {
      items.forEach((item) => item.classList.remove("current"));
      items[closestIndex].classList.add("current");
      // 确保当前项在目录中可见
      items[closestIndex].scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }

  // ── 初始化 ────────────────────────────────────────────────
  function init() {
    // 等待页面加载完成
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        setTimeout(startExtension, 2000);
      });
    } else {
      setTimeout(startExtension, 2000);
    }
  }

  function startExtension() {
    createTocPanel();
    observeChat();
    setupScrollHighlight();

    // 定期扫描，确保不遗漏
    setInterval(() => {
      scanQuestions();
    }, 5000);
  }

  init();
})();
