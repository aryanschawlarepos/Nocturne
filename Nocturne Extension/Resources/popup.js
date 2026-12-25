const api = globalThis.browser ?? globalThis.chrome;
const shared = globalThis.NocturneShared;

const domainEl = document.getElementById("domain");
const ignoreDetectedDarkEl = document.getElementById("ignore-detected-dark");
const themeListEl = document.getElementById("theme-list");
const defaultThemeListEl = document.getElementById("default-theme-list");
const customThemeListEl = document.getElementById("custom-theme-list");
const customThemeEmptyEl = document.getElementById("custom-theme-empty");
const defaultThemeBtn = document.getElementById("use-default-theme");
const statusCopyEl = document.getElementById("status-copy");
const globalEnabledEl = document.getElementById("global-enabled");
const followSystemEl = document.getElementById("follow-system");
const dimImagesEl = document.getElementById("dim-images");
const themeNameEl = document.getElementById("theme-name");
const themeBgEl = document.getElementById("theme-bg");
const themeTextEl = document.getElementById("theme-text");
const themeLinkEl = document.getElementById("theme-link");
const themeNocturnalEl = document.getElementById("theme-nocturnal");
const saveThemeBtn = document.getElementById("save-theme");
const siteModeEl = document.getElementById("site-mode");
const siteThemeNameEl = document.getElementById("site-theme-name");
const defaultThemeNameEl = document.getElementById("default-theme-name");
const siteModeCopyEl = document.getElementById("site-mode-copy");

const state = {
  domain: "",
  tabId: null,
  settings: shared.cloneSettings(shared.DEFAULT_SETTINGS),
  nativeDark: false,
  view: "main"
};

function showView(name) {
  state.view = name;
  document.querySelectorAll(".view").forEach((view) => {
    view.hidden = view.id !== "view-" + name;
  });
}

function setStatus(text) {
  statusCopyEl.textContent = text;
}

function currentRule() {
  const match = shared.findSiteRule(state.settings, state.domain);
  return match ? match.rule : { enabled: true, theme: null, ignoreDetectedDark: false, mode: "auto" };
}

function themeName(id) {
  return shared.themeById(state.settings, id || state.settings.defaultTheme).name;
}

function themeButton(theme, selected, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "theme-option";
  button.innerHTML = `<span class="leading"><span class="swatch" style="background:${theme.bg}"></span><span>${theme.name}</span></span>${selected ? '<span class="check">✓</span>' : ""}`;
  button.addEventListener("click", onClick);
  return button;
}

function renderThemes() {
  const rule = currentRule();
  themeListEl.innerHTML = "";
  defaultThemeListEl.innerHTML = "";
  customThemeListEl.innerHTML = "";

  shared.availableThemes(state.settings).forEach((theme) => {
    defaultThemeListEl.appendChild(
      themeButton(theme, state.settings.defaultTheme === theme.id, () => patchSettings({ defaultTheme: theme.id }))
    );
    const selected = rule.theme ? rule.theme === theme.id : state.settings.defaultTheme === theme.id;
    themeListEl.appendChild(
      themeButton(theme, selected, () => saveRule({
        mode: rule.mode,
        theme: theme.id,
        ignoreDetectedDark: ignoreDetectedDarkEl.checked
      }))
    );
  });

  const customThemes = state.settings.customThemes || [];
  customThemeEmptyEl.hidden = customThemes.length > 0;
  customThemes.forEach((theme) => {
    const row = document.createElement("div");
    row.className = "custom-theme-row";
    row.innerHTML = `<span class="leading"><span class="swatch" style="background:${theme.bg}"></span><span>${theme.name}</span></span>`;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "delete-theme";
    button.textContent = "Delete";
    button.setAttribute("aria-label", `Delete ${theme.name}`);
    button.addEventListener("click", () => {
      deleteCustomTheme(theme).catch((error) => {
        setStatus(String(error && error.message ? error.message : error));
      });
    });
    row.appendChild(button);
    customThemeListEl.appendChild(row);
  });
}

function renderMode(mode) {
  siteModeEl.querySelectorAll("button").forEach((button) => {
    const selected = button.dataset.mode === mode;
    button.setAttribute("aria-checked", selected ? "true" : "false");
  });
  if (mode === "on") {
    siteModeCopyEl.textContent = "Always applies Nocturne on this website, even in light appearance.";
  } else if (mode === "off") {
    siteModeCopyEl.textContent = "Never leaves this website unchanged.";
  } else {
    siteModeCopyEl.textContent = "Auto follows your default settings for this website.";
  }
}

function render() {
  const rule = currentRule();
  const policy = shared.resolvePolicy(
    state.settings,
    state.domain,
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );

  domainEl.textContent = state.domain || "This page";
  ignoreDetectedDarkEl.checked = rule.ignoreDetectedDark === true;
  globalEnabledEl.checked = state.settings.globalEnabled;
  followSystemEl.checked = state.settings.followSystem;
  dimImagesEl.checked = state.settings.dimImages;
  siteThemeNameEl.textContent = rule.theme ? themeName(rule.theme) : "Default";
  defaultThemeNameEl.textContent = themeName(state.settings.defaultTheme);
  renderMode(rule.mode || "auto");
  renderThemes();

  if (!state.settings.globalEnabled) {
    setStatus("Nocturne is turned off.");
  } else if (state.nativeDark && policy.active && !(policy.theme && policy.theme.nocturnal) && !policy.ignoreDetectedDark) {
    setStatus("This site already uses a dark appearance, so Nocturne stays out of the way.");
  } else if (!policy.active) {
    setStatus("Dark mode is inactive on this page right now.");
  } else {
    setStatus(`Using ${policy.theme.name} on this site.`);
  }
}

async function loadActiveTab() {
  const tabs = await api.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  state.tabId = tab && tab.id;
  try {
    state.domain = shared.normalizeDomain(tab && tab.url ? new URL(tab.url).hostname : "");
  } catch (_error) {
    state.domain = "";
  }
}

async function loadSettings() {
  const response = await api.runtime.sendMessage({ type: "getSettings" });
  if (response && response.settings) {
    state.settings = shared.cloneSettings(response.settings);
  }
}

async function loadPageStatus() {
  if (!state.tabId) return;
  try {
    const status = await api.tabs.sendMessage(state.tabId, { type: "nocturne:getStatus" });
    state.nativeDark = Boolean(status && status.nativeDark);
  } catch (_error) {
    state.nativeDark = false;
  }
}

async function notifyTab() {
  if (!state.tabId) return;
  api.tabs.sendMessage(state.tabId, { type: "nocturne:settingsUpdated" }).catch(() => {});
}

function previewMode() {
  return !(api && api.runtime && api.runtime.sendMessage && api.runtime.id);
}

async function patchSettings(patch) {
  if (previewMode()) {
    state.settings = shared.cloneSettings(Object.assign({}, state.settings, patch));
    render();
    return;
  }
  const response = await api.runtime.sendMessage({ type: "patchSettings", patch });
  if (!response || response.ok === false) {
    setStatus((response && response.error) || "Could not save app settings.");
    return;
  }
  state.settings = shared.cloneSettings(response.settings);
  await notifyTab();
  render();
}

async function saveRule(next) {
  if (!state.domain) {
    setStatus("This page does not expose a site name Nocturne can store.");
    return;
  }
  const mode = next.mode || "auto";
  if (previewMode()) {
    const siteRules = Object.assign({}, state.settings.siteRules);
    siteRules[state.domain] = {
      enabled: mode !== "off",
      theme: next.theme,
      ignoreDetectedDark: next.ignoreDetectedDark === true,
      mode
    };
    state.settings = shared.cloneSettings(Object.assign({}, state.settings, { siteRules }));
    render();
    return;
  }
  const response = await api.runtime.sendMessage({
    type: "setSiteRule",
    domain: state.domain,
    enabled: mode !== "off",
    theme: next.theme,
    ignoreDetectedDark: next.ignoreDetectedDark === true,
    mode
  });
  if (!response || response.ok === false) {
    setStatus((response && response.error) || "Could not save this site rule.");
    return;
  }
  state.settings = shared.cloneSettings(response.settings);
  await notifyTab();
  render();
}

async function saveCustomTheme() {
  const name = themeNameEl.value.trim();
  if (!name) {
    setStatus("Give the new theme a name.");
    showView("main");
    return;
  }
  const theme = {
    id: `custom-${Date.now()}`,
    name,
    bg: themeBgEl.value,
    text: themeTextEl.value,
    link: themeLinkEl.value,
    nocturnal: themeNocturnalEl.checked
  };
  if (previewMode()) {
    const customThemes = (state.settings.customThemes || []).concat([theme]);
    state.settings = shared.cloneSettings(Object.assign({}, state.settings, { customThemes }));
    themeNameEl.value = "";
    render();
    showView("custom-themes");
    setStatus(`Saved ${name}.`);
    return;
  }
  const response = await api.runtime.sendMessage({
    type: "saveCustomTheme",
    theme
  });
  if (!response || response.ok === false) {
    setStatus((response && response.error) || "Could not save that theme.");
    showView("main");
    return;
  }
  state.settings = shared.cloneSettings(response.settings);
  themeNameEl.value = "";
  await notifyTab();
  render();
  showView("custom-themes");
  setStatus(`Saved ${name}.`);
}

async function deleteCustomTheme(theme) {
  if (previewMode()) {
    const customThemes = (state.settings.customThemes || []).filter((item) => item.id !== theme.id);
    const siteRules = Object.assign({}, state.settings.siteRules);
    Object.keys(siteRules).forEach((domain) => {
      if (siteRules[domain] && siteRules[domain].theme === theme.id) {
        siteRules[domain] = Object.assign({}, siteRules[domain], { theme: null });
      }
    });
    const defaultTheme = state.settings.defaultTheme === theme.id ? "dark" : state.settings.defaultTheme;
    state.settings = shared.cloneSettings(Object.assign({}, state.settings, { customThemes, siteRules, defaultTheme }));
    render();
    setStatus(`Deleted ${theme.name}.`);
    return;
  }
  const response = await api.runtime.sendMessage({ type: "deleteCustomTheme", id: theme.id });
  if (!response || response.ok === false) {
    setStatus((response && response.error) || "Could not delete that theme.");
    return;
  }
  state.settings = shared.cloneSettings(response.settings);
  await notifyTab();
  render();
  setStatus(`Deleted ${theme.name}.`);
}

siteModeEl.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-mode]");
  if (!button) return;
  const rule = currentRule();
  saveRule({
    mode: button.dataset.mode,
    theme: rule.theme,
    ignoreDetectedDark: ignoreDetectedDarkEl.checked
  });
});

ignoreDetectedDarkEl.addEventListener("change", () => {
  const rule = currentRule();
  saveRule({
    mode: rule.mode,
    theme: rule.theme,
    ignoreDetectedDark: ignoreDetectedDarkEl.checked
  });
});

defaultThemeBtn.addEventListener("click", () => {
  const rule = currentRule();
  saveRule({
    mode: rule.mode,
    theme: null,
    ignoreDetectedDark: ignoreDetectedDarkEl.checked
  });
});

globalEnabledEl.addEventListener("change", () => {
  patchSettings({ globalEnabled: globalEnabledEl.checked });
});

followSystemEl.addEventListener("change", () => {
  patchSettings({ followSystem: followSystemEl.checked });
});

dimImagesEl.addEventListener("change", () => {
  patchSettings({ dimImages: dimImagesEl.checked });
});

saveThemeBtn.addEventListener("click", () => {
  saveCustomTheme();
});

document.getElementById("open-site-theme").addEventListener("click", () => showView("site-theme"));
document.getElementById("open-defaults").addEventListener("click", () => showView("defaults"));
document.getElementById("open-default-theme").addEventListener("click", () => showView("default-theme"));
document.getElementById("open-custom-themes").addEventListener("click", () => showView("custom-themes"));
document.getElementById("open-new-theme").addEventListener("click", () => showView("new-theme"));
document.querySelectorAll("[data-back]").forEach((button) => {
  button.addEventListener("click", () => showView(button.dataset.back));
});

(async function init() {
  try {
    if (previewMode()) {
      state.domain = "example.com";
      render();
      return;
    }
    await loadActiveTab();
    await loadSettings();
    await loadPageStatus();
    render();
  } catch (error) {
    setStatus(String(error && error.message ? error.message : error));
  }
})();
