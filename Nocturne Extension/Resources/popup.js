const api = globalThis.browser ?? globalThis.chrome;
const shared = globalThis.NocturneShared;

const domainEl = document.getElementById("domain");
const pillEl = document.getElementById("status-pill");
const enabledEl = document.getElementById("site-enabled");
const ignoreDetectedDarkEl = document.getElementById("ignore-detected-dark");
const themeListEl = document.getElementById("theme-list");
const defaultThemeListEl = document.getElementById("default-theme-list");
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

const state = {
  domain: "",
  tabId: null,
  settings: shared.cloneSettings(shared.DEFAULT_SETTINGS),
  nativeDark: false
};

function setStatus(text, mode) {
  statusCopyEl.textContent = text;
  pillEl.className = "pill" + (mode ? " " + mode : "");
  pillEl.textContent = mode === "on" ? "Dark" : mode === "off" ? "Off" : "Idle";
}

function currentRule() {
  const match = shared.findSiteRule(state.settings, state.domain);
  return match ? match.rule : { enabled: true, theme: null, ignoreDetectedDark: false };
}

function themeButton(theme, selected, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "theme-option" + (selected ? " selected" : "");
  button.innerHTML = `<span>${theme.name}</span><span class="swatch" style="background:${theme.bg}"></span>`;
  button.addEventListener("click", onClick);
  return button;
}

function renderThemes() {
  const rule = currentRule();
  themeListEl.innerHTML = "";
  defaultThemeListEl.innerHTML = "";

  shared.availableThemes(state.settings).forEach((theme) => {
    defaultThemeListEl.appendChild(
      themeButton(theme, state.settings.defaultTheme === theme.id, () => patchSettings({ defaultTheme: theme.id }))
    );
    themeListEl.appendChild(
      themeButton(theme, rule.theme === theme.id, () => saveRule({
        enabled: enabledEl.checked,
        theme: theme.id,
        ignoreDetectedDark: ignoreDetectedDarkEl.checked
      }))
    );
  });
}

function render() {
  const rule = currentRule();
  const policy = shared.resolvePolicy(
    state.settings,
    state.domain,
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );

  domainEl.textContent = state.domain || "This page";
  enabledEl.checked = rule.enabled !== false;
  ignoreDetectedDarkEl.checked = rule.ignoreDetectedDark === true;
  globalEnabledEl.checked = state.settings.globalEnabled;
  followSystemEl.checked = state.settings.followSystem;
  dimImagesEl.checked = state.settings.dimImages;
  renderThemes();

  if (!state.settings.globalEnabled) {
    setStatus("Nocturne is turned off.", "off");
  } else if (state.nativeDark && policy.active && !(policy.theme && policy.theme.nocturnal) && !policy.ignoreDetectedDark) {
    setStatus("This site already uses a dark appearance, so Nocturne stays out of the way.", "off");
  } else if (!policy.active) {
    setStatus("Dark mode is inactive on this page right now.", "off");
  } else {
    setStatus(`Using ${policy.theme.name} on this site.`, "on");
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

async function patchSettings(patch) {
  const response = await api.runtime.sendMessage({ type: "patchSettings", patch });
  if (!response || response.ok === false) {
    setStatus((response && response.error) || "Could not save app settings.", "off");
    return;
  }
  state.settings = shared.cloneSettings(response.settings);
  await notifyTab();
  render();
}

async function saveRule(next) {
  if (!state.domain) {
    setStatus("This page does not expose a site name Nocturne can store.", "off");
    return;
  }
  const response = await api.runtime.sendMessage({
    type: "setSiteRule",
    domain: state.domain,
    enabled: next.enabled,
    theme: next.theme,
    ignoreDetectedDark: next.ignoreDetectedDark === true
  });
  if (!response || response.ok === false) {
    setStatus((response && response.error) || "Could not save this site rule.", "off");
    return;
  }
  state.settings = shared.cloneSettings(response.settings);
  await notifyTab();
  render();
}

async function saveCustomTheme() {
  const name = themeNameEl.value.trim();
  if (!name) {
    setStatus("Give the new theme a name.", "off");
    return;
  }
  const response = await api.runtime.sendMessage({
    type: "saveCustomTheme",
    theme: {
      id: `custom-${Date.now()}`,
      name,
      bg: themeBgEl.value,
      text: themeTextEl.value,
      link: themeLinkEl.value,
      nocturnal: themeNocturnalEl.checked
    }
  });
  if (!response || response.ok === false) {
    setStatus((response && response.error) || "Could not save that theme.", "off");
    return;
  }
  state.settings = shared.cloneSettings(response.settings);
  themeNameEl.value = "";
  await notifyTab();
  render();
  setStatus(`Saved ${name}.`, "on");
}

enabledEl.addEventListener("change", () => {
  const rule = currentRule();
  saveRule({
    enabled: enabledEl.checked,
    theme: rule.theme,
    ignoreDetectedDark: ignoreDetectedDarkEl.checked
  });
});

ignoreDetectedDarkEl.addEventListener("change", () => {
  const rule = currentRule();
  saveRule({
    enabled: enabledEl.checked,
    theme: rule.theme,
    ignoreDetectedDark: ignoreDetectedDarkEl.checked
  });
});

defaultThemeBtn.addEventListener("click", () => {
  saveRule({
    enabled: enabledEl.checked,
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

(async function init() {
  try {
    await loadActiveTab();
    await loadSettings();
    await loadPageStatus();
    render();
  } catch (error) {
    setStatus(String(error && error.message ? error.message : error), "off");
  }
})();
