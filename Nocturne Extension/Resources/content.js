(() => {
  const api = globalThis.browser ?? globalThis.chrome;
  const shared = globalThis.NocturneShared;
  const STYLE_ID = "nocturne-engine-style";
  const VAR_STYLE_ID = "nocturne-css-vars";
  const SKIP_TAGS = new Set([
    "SCRIPT", "STYLE", "LINK", "META", "NOSCRIPT", "BR", "WBR", "TEMPLATE", "HEAD", "TITLE"
  ]);
  const MEDIA_TAGS = new Set(["IMG", "VIDEO", "CANVAS", "SVG", "PICTURE", "SOURCE"]);

  const state = {
    settings: shared.cloneSettings(shared.DEFAULT_SETTINGS),
    policy: null,
    observer: null,
    pending: new Set(),
    scheduled: false,
    applying: false,
    nativeDark: false,
    started: false
  };

  const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

  function hostname() {
    try {
      return location.hostname || "";
    } catch (_error) {
      return "";
    }
  }

  function earlyPaint() {
    const root = document.documentElement;
    if (!root) return;
    if (darkQuery.matches) {
      root.setAttribute("data-nocturne", "pending");
    }
  }

  earlyPaint();

  function parseColor(value) {
    if (!value || value === "transparent" || value === "none") return null;
    const input = String(value).trim().toLowerCase();
    if (input === "rgba(0, 0, 0, 0)" || input === "rgb(0 0 0 / 0)") return null;

    const rgb = input.match(/^rgba?\(\s*([0-9.]+)\s*[, ]\s*([0-9.]+)\s*[, ]\s*([0-9.]+)(?:\s*[,/]\s*([0-9.]+%?))?\s*\)$/);
    if (rgb) {
      const alphaRaw = rgb[4];
      let a = 1;
      if (alphaRaw != null) {
        a = alphaRaw.endsWith("%") ? Number(alphaRaw.slice(0, -1)) / 100 : Number(alphaRaw);
      }
      return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]), a };
    }

    const hex = input.match(/^#([0-9a-f]{3,8})$/);
    if (hex) {
      let h = hex[1];
      if (h.length === 3 || h.length === 4) {
        h = h.split("").map((ch) => ch + ch).join("");
      }
      const r = parseInt(h.slice(0, 2), 16);
      const g = parseInt(h.slice(2, 4), 16);
      const b = parseInt(h.slice(4, 6), 16);
      const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
      return { r, g, b, a };
    }
    return null;
  }

  function channel(value) {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }

  function luminance(color) {
    if (!color) return 1;
    return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
  }

  function isMostlyTransparent(color) {
    return !color || color.a < 0.08;
  }

  function readBackground(element) {
    const style = getComputedStyle(element);
    const color = parseColor(style.backgroundColor);
    if (!isMostlyTransparent(color)) return color;
    return null;
  }

  function pageLooksDark() {
    const html = document.documentElement;
    const body = document.body;
    const htmlBg = html ? readBackground(html) : null;
    const bodyBg = body ? readBackground(body) : null;
    const color = bodyBg || htmlBg;
    if (!color) return false;
    return luminance(color) < 0.25;
  }

  function isNocturneSheet(sheet) {
    const href = (sheet && sheet.href) || "";
    if (href.includes("content.css")) return true;
    const ownerId = sheet && sheet.ownerNode && sheet.ownerNode.id;
    return ownerId === STYLE_ID || ownerId === VAR_STYLE_ID;
  }

  function declaredDarkScheme() {
    const metas = document.querySelectorAll('meta[name="color-scheme"], meta[name="supported-color-schemes"]');
    for (const meta of metas) {
      const content = (meta.getAttribute("content") || "").trim().toLowerCase();
      if (content === "dark" || content === "dark only") return true;
    }

    const root = document.documentElement;
    const paintedByNocturne = Boolean(root && (root.classList.contains("nocturne-on") || root.getAttribute("data-nocturne") === "pending"));
    if (!paintedByNocturne) {
      const htmlScheme = (getComputedStyle(root).colorScheme || "").toLowerCase();
      if (htmlScheme === "dark" || htmlScheme === "dark only") return true;
    }

    try {
      for (const sheet of Array.from(document.styleSheets)) {
        if (isNocturneSheet(sheet)) continue;
        let rules;
        try {
          rules = sheet.cssRules;
        } catch (_error) {
          continue;
        }
        if (!rules) continue;
        for (const rule of Array.from(rules)) {
          const text = rule.cssText || "";
          if (/color-scheme\s*:\s*dark(\s+only)?\s*;/i.test(text) && !/light/i.test((text.split("color-scheme")[1] || ""))) {
            return true;
          }
        }
      }
    } catch (_error) {
      // Stylesheet inspection is best-effort.
    }
    return false;
  }

  function siteAlreadyDark() {
    const root = document.documentElement;
    if (root && root.classList.contains("nocturne-on")) {
      return Boolean(state.nativeDark);
    }
    if (pageLooksDark()) {
      const textSource = document.body || document.documentElement;
      const text = parseColor(getComputedStyle(textSource).color);
      if (text && luminance(text) < 0.35) {
        // Dark canvas with still-dark text is not a finished native theme.
        return declaredDarkScheme();
      }
      return true;
    }
    return declaredDarkScheme() && darkQuery.matches;
  }

  function isNocturnal(theme) {
    return Boolean(theme && theme.nocturnal);
  }

  function themeCss(theme) {
    if (isNocturnal(theme)) {
      return `
        html.nocturne-on.nocturne-nocturnal {
          --nocturne-bg: ${theme.bg};
          --nocturne-surface: ${theme.surface || theme.bg};
          --nocturne-elevated: ${theme.elevated || theme.bg};
          --nocturne-text: inherit;
          --nocturne-muted: inherit;
          --nocturne-border: ${theme.border || theme.bg};
          --nocturne-link: inherit;
          --nocturne-input: ${theme.input || theme.bg};
          background-color: ${theme.bg} !important;
          color-scheme: dark;
        }
      `;
    }
    return `
      html.nocturne-on {
        --nocturne-bg: ${theme.bg};
        --nocturne-surface: ${theme.surface};
        --nocturne-elevated: ${theme.elevated};
        --nocturne-text: ${theme.text};
        --nocturne-muted: ${theme.muted};
        --nocturne-border: ${theme.border};
        --nocturne-link: ${theme.link};
        --nocturne-input: ${theme.input};
        background-color: ${theme.bg} !important;
        color: ${theme.text} !important;
        color-scheme: dark;
      }
    `;
  }

  function ensureStyleTag(id, css) {
    let tag = document.getElementById(id);
    if (!tag) {
      tag = document.createElement("style");
      tag.id = id;
      (document.head || document.documentElement).appendChild(tag);
    }
    tag.textContent = css;
    return tag;
  }

  function applyThemeVariables(theme) {
    const root = document.documentElement;
    root.style.setProperty("--nocturne-bg", theme.bg);
    root.style.setProperty("--nocturne-surface", theme.surface);
    root.style.setProperty("--nocturne-elevated", theme.elevated);
    root.style.setProperty("--nocturne-text", theme.text);
    root.style.setProperty("--nocturne-muted", theme.muted);
    root.style.setProperty("--nocturne-border", theme.border);
    root.style.setProperty("--nocturne-link", theme.link);
    root.style.setProperty("--nocturne-input", theme.input);
    ensureStyleTag(STYLE_ID, themeCss(theme));
  }

  function remapCssVariables() {
    const overrides = [];
    const rootStyle = getComputedStyle(document.documentElement);
    try {
      for (const sheet of Array.from(document.styleSheets)) {
        const ownerId = sheet.ownerNode && sheet.ownerNode.id;
        if (ownerId === STYLE_ID || ownerId === VAR_STYLE_ID) continue;
        let rules;
        try {
          rules = sheet.cssRules;
        } catch (_error) {
          continue;
        }
        if (!rules) continue;
        for (const rule of Array.from(rules)) {
          if (!rule.style || !rule.selectorText) continue;
          if (!/(^|,)\s*(:root|html|body)\b/.test(rule.selectorText)) continue;
          for (const name of Array.from(rule.style)) {
            if (!name.startsWith("--") || name.startsWith("--nocturne-")) continue;
            const raw = rootStyle.getPropertyValue(name).trim() || rule.style.getPropertyValue(name).trim();
            const color = parseColor(raw);
            if (!color || color.a < 0.2) continue;
            const lum = luminance(color);
            if (lum >= 0.72) {
              overrides.push(`${name}: var(--nocturne-bg) !important;`);
            } else if (lum >= 0.48) {
              overrides.push(`${name}: var(--nocturne-surface) !important;`);
            } else if (lum <= 0.22 && !(state.policy && isNocturnal(state.policy.theme))) {
              overrides.push(`${name}: var(--nocturne-text) !important;`);
            }
          }
        }
      }
    } catch (_error) {
      // Cross-origin stylesheets are ignored.
    }

    if (overrides.length) {
      ensureStyleTag(VAR_STYLE_ID, `html.nocturne-on { ${overrides.join(" ")} }`);
    }
  }

  function isMediaElement(element) {
    return MEDIA_TAGS.has(element.tagName);
  }

  function isInsideProtectedMedia(element) {
    if (element.tagName === "SVG") return false;
    return Boolean(element.closest && element.closest("svg, picture"));
  }

  function classifyBackground(color) {
    if (isMostlyTransparent(color)) return null;
    const lum = luminance(color);
    if (lum >= 0.78) return "bg";
    if (lum >= 0.5) return "surface";
    if (lum >= 0.32) return "elevated";
    return null;
  }

  function classifyForeground(color, element) {
    if (!color) return null;
    const lum = luminance(color);
    const isLink = element.tagName === "A" || element.closest("a");
    if (isLink && lum <= 0.55) return "link";
    if (lum <= 0.28) return "text";
    if (lum <= 0.46) return "muted";
    return null;
  }

  function keepRemappedBackground(element, color) {
    const existing = element.getAttribute("data-nocturne-bg");
    if (!existing || !color) return null;
    return luminance(color) < 0.32 ? existing : null;
  }

  function keepRemappedForeground(element, color) {
    const existing = element.getAttribute("data-nocturne-fg");
    if (!existing || !color) return null;
    return luminance(color) >= 0.46 ? existing : null;
  }

  function keepRemappedBorder(element, color, style) {
    if (element.getAttribute("data-nocturne-border") !== "1") return false;
    if (!color || style.borderTopStyle === "none") return false;
    return luminance(color) <= 0.55;
  }

  function looksLikePhotoBackground(style) {
    const image = style.backgroundImage || "";
    if (!image || image === "none") return false;
    if (/url\(/i.test(image) && !/gradient\(/i.test(image)) return true;
    return false;
  }

  function rgbToHsl(color) {
    const r = color.r / 255;
    const g = color.g / 255;
    const b = color.b / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return { h: 0, s: 0, l };
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h = 0;
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return { h: h / 6, s, l };
  }

  function hueToRgb(p, q, t) {
    let value = t;
    if (value < 0) value += 1;
    if (value > 1) value -= 1;
    if (value < 1 / 6) return p + (q - p) * 6 * value;
    if (value < 1 / 2) return q;
    if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
    return p;
  }

  function hslToRgb(h, s, l) {
    if (s === 0) {
      const gray = Math.round(l * 255);
      return { r: gray, g: gray, b: gray };
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return {
      r: Math.round(hueToRgb(p, q, h + 1 / 3) * 255),
      g: Math.round(hueToRgb(p, q, h) * 255),
      b: Math.round(hueToRgb(p, q, h - 1 / 3) * 255)
    };
  }

  function liftTextForMidnight(color) {
    if (!color) return null;
    if (luminance(color) >= 0.42) return null;
    const hsl = rgbToHsl(color);
    const lifted = hslToRgb(hsl.h, Math.min(1, hsl.s * 1.05), Math.max(hsl.l, 0.78));
    return `rgb(${lifted.r}, ${lifted.g}, ${lifted.b})`;
  }

  function clearLiftedText(element) {
    if (element.getAttribute("data-nocturne-lifted") === "1") {
      element.style.removeProperty("color");
      element.removeAttribute("data-nocturne-lifted");
    }
  }

  function processNocturnalElement(element, style) {
    if (looksLikePhotoBackground(style)) {
      element.setAttribute("data-nocturne-photo", "1");
      element.removeAttribute("data-nocturne-flat");
      element.style.setProperty("background-color", "transparent", "important");
    } else {
      if (element.getAttribute("data-nocturne-photo") === "1") {
        element.style.removeProperty("background-color");
      }
      element.removeAttribute("data-nocturne-photo");
      element.setAttribute("data-nocturne-flat", "1");
    }

    element.removeAttribute("data-nocturne-fg");
    element.removeAttribute("data-nocturne-bg");
    element.removeAttribute("data-nocturne-border");

    clearLiftedText(element);
    const fg = parseColor(getComputedStyle(element).color);
    const lifted = liftTextForMidnight(fg);
    if (lifted) {
      element.style.setProperty("color", lifted, "important");
      element.setAttribute("data-nocturne-lifted", "1");
    }
  }

  function processElement(element) {
    if (!(element instanceof Element)) return;
    if (SKIP_TAGS.has(element.tagName)) return;
    if (element.id === STYLE_ID || element.id === VAR_STYLE_ID) return;

    const nocturnal = Boolean(state.policy && isNocturnal(state.policy.theme));

    if (isMediaElement(element)) {
      element.setAttribute("data-nocturne-media", "1");
      if (element.tagName === "SVG" && !nocturnal) {
        remapIconSvg(element);
      }
      return;
    }
    if (isInsideProtectedMedia(element)) return;

    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden") return;

    if (nocturnal) {
      processNocturnalElement(element, style);
      return;
    }

    if (!looksLikePhotoBackground(style)) {
      const bg = parseColor(style.backgroundColor);
      const bgKind = classifyBackground(bg) || keepRemappedBackground(element, bg);
      if (bgKind) element.setAttribute("data-nocturne-bg", bgKind);
      else element.removeAttribute("data-nocturne-bg");
    }

    const fg = parseColor(style.color);
    const fgKind = classifyForeground(fg, element) || keepRemappedForeground(element, fg);
    if (fgKind) element.setAttribute("data-nocturne-fg", fgKind);
    else element.removeAttribute("data-nocturne-fg");

    const border = parseColor(style.borderTopColor);
    if ((border && border.a > 0.15 && luminance(border) > 0.55 && style.borderTopStyle !== "none") || keepRemappedBorder(element, border, style)) {
      element.setAttribute("data-nocturne-border", "1");
    } else {
      element.removeAttribute("data-nocturne-border");
    }
  }

  function remapIconSvg(svg) {
    const rect = svg.getBoundingClientRect();
    const small = (rect.width && rect.width <= 64) || (rect.height && rect.height <= 64) || svg.getAttribute("aria-hidden") === "true";
    if (!small) return;
    const fill = parseColor(svg.getAttribute("fill") || getComputedStyle(svg).fill);
    if (fill && luminance(fill) < 0.35) {
      svg.style.setProperty("color", "var(--nocturne-text)");
      svg.style.setProperty("fill", "currentColor");
    }
  }

  function collectElements(node, bucket) {
    if (!node) return;
    if (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
      node.childNodes.forEach((child) => collectElements(child, bucket));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    bucket.push(node);
    if (node.shadowRoot) {
      collectElements(node.shadowRoot, bucket);
      observeRoot(node.shadowRoot);
    }
    const children = node.children;
    for (let i = 0; i < children.length; i += 1) {
      collectElements(children[i], bucket);
    }
  }

  function processNodes(nodes) {
    if (!state.policy || !state.policy.active || state.nativeDark) return;
    const elements = [];
    nodes.forEach((node) => collectElements(node, elements));
    const limit = Math.min(elements.length, 400);
    for (let i = 0; i < limit; i += 1) {
      processElement(elements[i]);
    }
    if (elements.length > limit) {
      const rest = elements.slice(limit);
      const idle = window.requestIdleCallback || ((cb) => setTimeout(() => cb({ timeRemaining: () => 8 }), 16));
      idle(() => {
        rest.forEach(processElement);
      });
    }
  }

  function flushPending() {
    state.scheduled = false;
    if (!state.pending.size) return;
    const nodes = Array.from(state.pending);
    state.pending.clear();
    processNodes(nodes);
  }

  function scheduleFlush() {
    if (state.scheduled) return;
    state.scheduled = true;
    requestAnimationFrame(flushPending);
  }

  function observeRoot(root) {
    if (!state.observer || !root) return;
    state.observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style"]
    });
  }

  function startObserver() {
    if (state.observer) return;
    state.observer = new MutationObserver((records) => {
      if (state.applying) return;
      for (const record of records) {
        if (record.type === "childList") {
          record.addedNodes.forEach((node) => state.pending.add(node));
        } else if (record.type === "attributes" && record.target) {
          if (record.target.id === STYLE_ID || record.target.id === VAR_STYLE_ID) continue;
          state.pending.add(record.target);
        }
      }
      scheduleFlush();
    });
    observeRoot(document.documentElement);
    if (document.body) observeRoot(document.body);
  }

  function stopObserver() {
    if (!state.observer) return;
    state.observer.disconnect();
    state.observer = null;
    state.pending.clear();
  }

  function clearMarks(root) {
    const scope = root || document;
    scope.querySelectorAll("[data-nocturne-bg], [data-nocturne-fg], [data-nocturne-border], [data-nocturne-media], [data-nocturne-photo], [data-nocturne-flat], [data-nocturne-lifted]").forEach((el) => {
      el.removeAttribute("data-nocturne-bg");
      el.removeAttribute("data-nocturne-fg");
      el.removeAttribute("data-nocturne-border");
      el.removeAttribute("data-nocturne-media");
      if (el.getAttribute("data-nocturne-photo") === "1") {
        el.style.removeProperty("background-color");
      }
      el.removeAttribute("data-nocturne-photo");
      el.removeAttribute("data-nocturne-flat");
      clearLiftedText(el);
    });
  }

  function teardown() {
    state.applying = true;
    stopObserver();
    const root = document.documentElement;
    root.classList.remove("nocturne-on", "nocturne-dim", "nocturne-nocturnal");
    root.classList.add("nocturne-skip");
    root.removeAttribute("data-nocturne");
    clearMarks(document);
    const style = document.getElementById(STYLE_ID);
    const vars = document.getElementById(VAR_STYLE_ID);
    if (style) style.remove();
    if (vars) vars.remove();
    state.applying = false;
  }

  function activate(policy) {
    state.applying = true;
    state.nativeDark = false;
    const root = document.documentElement;
    root.classList.remove("nocturne-skip");
    root.classList.add("nocturne-on");
    root.classList.toggle("nocturne-dim", Boolean(policy.dimImages));
    root.classList.toggle("nocturne-nocturnal", isNocturnal(policy.theme));
    root.setAttribute("data-nocturne", "on");
    applyThemeVariables(policy.theme);
    remapCssVariables();
    processNodes([document.documentElement]);
    startObserver();
    state.applying = false;
  }

  function applyPolicy() {
    const policy = shared.resolvePolicy(state.settings, hostname(), darkQuery.matches);
    state.policy = policy;

    const readyToJudge = Boolean(document.body) || document.readyState !== "loading";
    const forceApply = Boolean(policy.active && (isNocturnal(policy.theme) || policy.ignoreDetectedDark));
    if (policy.active && readyToJudge && siteAlreadyDark() && !forceApply) {
      state.nativeDark = true;
      teardown();
      document.documentElement.classList.add("nocturne-skip");
      return;
    }

    if (!policy.active) {
      teardown();
      return;
    }

    activate(policy);
  }

  async function readLocalSettings() {
    if (!api || !api.storage || !api.storage.local) {
      return shared.cloneSettings(shared.DEFAULT_SETTINGS);
    }
    const stored = await api.storage.local.get("nocturneSettings");
    return shared.cloneSettings(stored.nocturneSettings || shared.DEFAULT_SETTINGS);
  }

  async function refreshFromBackground() {
    if (!api || !api.runtime || !api.runtime.sendMessage) return null;
    try {
      const response = await api.runtime.sendMessage({ type: "getSettings" });
      if (response && response.settings) {
        return shared.cloneSettings(response.settings);
      }
    } catch (_error) {
      // Background may be waking up; local cache is enough for first paint.
    }
    return null;
  }

  async function boot() {
    if (state.started) return;
    state.started = true;

    state.settings = await readLocalSettings();
    applyPolicy();

    const remote = await refreshFromBackground();
    if (remote) {
      state.settings = remote;
      applyPolicy();
    }
  }

  function onReady() {
    applyPolicy();
  }

  darkQuery.addEventListener("change", () => applyPolicy());

  if (api && api.storage && api.storage.onChanged) {
    api.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes.nocturneSettings) return;
      state.settings = shared.cloneSettings(changes.nocturneSettings.newValue);
      applyPolicy();
    });
  }

  if (api && api.runtime && api.runtime.onMessage) {
    api.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message) return;
      if (message.type === "nocturne:settingsUpdated") {
        refreshFromBackground().then((remote) => {
          if (remote) state.settings = remote;
          else if (message.settings) state.settings = shared.cloneSettings(message.settings);
          applyPolicy();
        });
        return;
      }
      if (message.type !== "nocturne:getStatus") return;
      const policy = shared.resolvePolicy(state.settings, hostname(), darkQuery.matches);
      const forceApply = isNocturnal(policy.theme) || policy.ignoreDetectedDark;
      sendResponse({
        nativeDark: !forceApply && (state.nativeDark || siteAlreadyDark()),
        active: Boolean(policy.active && (forceApply || !state.nativeDark)),
        ignoreDetectedDark: Boolean(policy.ignoreDetectedDark),
        themeId: policy.themeId,
        domain: shared.normalizeDomain(hostname())
      });
      return true;
    });
  }

  document.addEventListener("DOMContentLoaded", onReady, { once: true });
  window.addEventListener("pageshow", () => {
    refreshFromBackground().then((remote) => {
      if (remote) state.settings = remote;
      applyPolicy();
    });
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    refreshFromBackground().then((remote) => {
      if (remote) state.settings = remote;
      applyPolicy();
    });
  });

  boot();
})();
