const api = globalThis.browser ?? globalThis.chrome;
const STORAGE_KEY = "nocturneSettings";
const NATIVE_APP_ID = "com.nocturne.safari";

function cloneDefaults() {
  return {
    globalEnabled: true,
    followSystem: true,
    defaultTheme: "dark",
    dimImages: false,
    siteRules: {},
    customThemes: [],
    updatedAt: Date.now()
  };
}

async function sendNative(message) {
  if (!api.runtime || !api.runtime.sendNativeMessage) {
    throw new Error("Native messaging is unavailable.");
  }
  return api.runtime.sendNativeMessage(NATIVE_APP_ID, message);
}

async function readLocal() {
  const stored = await api.storage.local.get(STORAGE_KEY);
  return stored[STORAGE_KEY] || cloneDefaults();
}

async function writeLocal(settings) {
  await api.storage.local.set({ [STORAGE_KEY]: settings });
  return settings;
}

async function pullNativeSettings() {
  try {
    const response = await sendNative({ type: "getSettings" });
    if (response && response.ok && response.settings) {
      await writeLocal(response.settings);
      return response.settings;
    }
  } catch (error) {
    console.warn("Nocturne could not read App Group settings.", error);
  }
  return readLocal();
}

async function pushNative(message) {
  const response = await sendNative(message);
  if (!response || response.ok === false) {
    throw new Error((response && response.error) || "The containing app rejected the settings update.");
  }
  if (response.settings) {
    await writeLocal(response.settings);
  }
  return response;
}

async function syncAndBroadcast() {
  const settings = await pullNativeSettings();
  try {
    const tabs = await api.tabs.query({});
    await Promise.all(
      tabs.map((tab) => {
        if (!tab.id) return Promise.resolve();
        return api.tabs.sendMessage(tab.id, { type: "nocturne:settingsUpdated", settings }).catch(() => {});
      })
    );
  } catch (_error) {
    // Tabs without content scripts are ignored.
  }
  return settings;
}

api.runtime.onInstalled.addListener(() => {
  syncAndBroadcast();
});

if (api.runtime.onStartup) {
  api.runtime.onStartup.addListener(() => {
    syncAndBroadcast();
  });
}

api.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const type = message && message.type;
  if (!type) return;

  (async () => {
    if (type === "getSettings") {
      const settings = await pullNativeSettings();
      sendResponse({ ok: true, settings });
      return;
    }

    if (type === "setSettings") {
      const response = await pushNative({ type: "setSettings", settings: message.settings || {} });
      sendResponse(response);
      return;
    }

    if (type === "patchSettings") {
      const response = await pushNative({ type: "patchSettings", patch: message.patch || {} });
      sendResponse(response);
      return;
    }

    if (type === "saveCustomTheme") {
      const response = await pushNative({ type: "saveCustomTheme", theme: message.theme || {} });
      sendResponse(response);
      return;
    }

    if (type === "deleteCustomTheme") {
      const response = await pushNative({ type: "deleteCustomTheme", id: message.id });
      sendResponse(response);
      return;
    }

    if (type === "setSiteRule") {
      const response = await pushNative({
        type: "setSiteRule",
        domain: message.domain,
        enabled: message.enabled,
        theme: message.theme ?? null,
        ignoreDetectedDark: message.ignoreDetectedDark === true,
        mode: message.mode || (message.enabled === false ? "off" : "auto")
      });
      sendResponse(response);
      return;
    }

    if (type === "removeSiteRule") {
      const response = await pushNative({ type: "removeSiteRule", domain: message.domain });
      sendResponse(response);
      return;
    }

    sendResponse({ ok: false, error: "Unknown message type." });
  })().catch((error) => {
    sendResponse({ ok: false, error: String(error && error.message ? error.message : error) });
  });

  return true;
});

syncAndBroadcast();
