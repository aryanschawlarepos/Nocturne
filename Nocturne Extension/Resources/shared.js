(function (root) {
  const THEME_IDS = ["dark", "regularDark", "trueBlack", "darkGray", "slate", "nocturnal"];

  const THEMES = {
    dark: {
      id: "dark",
      name: "Dark",
      bg: "#1c1c1e",
      surface: "#2c2c2e",
      elevated: "#3a3a3c",
      text: "#f2f2f7",
      muted: "#8e8e93",
      border: "#3a3a3c",
      link: "#64a8ff",
      input: "#1c1c1e",
      nocturnal: false
    },
    regularDark: {
      id: "regularDark",
      name: "Regular Dark",
      bg: "#1a1d21",
      surface: "#24282e",
      elevated: "#2e333a",
      text: "#e6e9ed",
      muted: "#9aa3ad",
      border: "#343a42",
      link: "#7eb6ff",
      input: "#16191d",
      nocturnal: false
    },
    trueBlack: {
      id: "trueBlack",
      name: "True Black",
      bg: "#000000",
      surface: "#0a0a0a",
      elevated: "#141414",
      text: "#f5f5f5",
      muted: "#a3a3a3",
      border: "#262626",
      link: "#8cb8ff",
      input: "#0d0d0d",
      nocturnal: false
    },
    darkGray: {
      id: "darkGray",
      name: "Dark Gray",
      bg: "#121212",
      surface: "#1c1c1c",
      elevated: "#242424",
      text: "#e8e8e8",
      muted: "#a0a0a0",
      border: "#2e2e2e",
      link: "#8ab4f8",
      input: "#1a1a1a",
      nocturnal: false
    },
    slate: {
      id: "slate",
      name: "Slate",
      bg: "#1e293b",
      surface: "#243044",
      elevated: "#334155",
      text: "#f1f5f9",
      muted: "#94a3b8",
      border: "#334155",
      link: "#7dd3fc",
      input: "#1b2536",
      nocturnal: false
    },
    nocturnal: {
      id: "nocturnal",
      name: "Nocturnal",
      bg: "#000000",
      surface: "#000000",
      elevated: "#000000",
      text: "#f5f5f5",
      muted: "#c8c8c8",
      border: "#111111",
      link: "#8cb8ff",
      input: "#000000",
      nocturnal: true,
      preserveText: true,
      forceOnNativeDark: true
    }
  };

  const DEFAULT_SETTINGS = {
    globalEnabled: true,
    followSystem: true,
    defaultTheme: "dark",
    dimImages: false,
    siteRules: {},
    customThemes: [],
    updatedAt: 0
  };

  function normalizeHex(value, fallback) {
    if (!value || typeof value !== "string") return fallback;
    let raw = value.trim().replace(/^#/, "");
    if (raw.length === 3) {
      raw = raw.split("").map((ch) => ch + ch).join("");
    }
    if (!/^[0-9a-fA-F]{6}$/.test(raw)) return fallback;
    return "#" + raw.toLowerCase();
  }

  function normalizeCustomTheme(input) {
    if (!input || typeof input !== "object" || !input.id) return null;
    const bg = normalizeHex(input.bg, "#121212");
    const text = normalizeHex(input.text, "#f2f2f2");
    return {
      id: String(input.id),
      name: (input.name && String(input.name).trim()) || "Custom Theme",
      bg,
      surface: normalizeHex(input.surface, bg),
      elevated: normalizeHex(input.elevated, bg),
      text,
      muted: normalizeHex(input.muted, text),
      border: normalizeHex(input.border, bg),
      link: normalizeHex(input.link, "#8ab4f8"),
      input: normalizeHex(input.input, bg),
      nocturnal: input.nocturnal === true,
      preserveText: input.nocturnal === true,
      forceOnNativeDark: input.nocturnal === true
    };
  }

  function cloneCustomThemes(input) {
    if (!Array.isArray(input)) return [];
    return input.map(normalizeCustomTheme).filter(Boolean);
  }

  function knownThemeIds(customThemes) {
    return THEME_IDS.concat(customThemes.map((theme) => theme.id));
  }

  function themeById(settings, themeId) {
    if (THEMES[themeId]) return THEMES[themeId];
    const custom = (settings.customThemes || []).find((theme) => theme.id === themeId);
    return custom || THEMES.dark;
  }

  function availableThemes(settings) {
    const builtIn = THEME_IDS.map((id) => THEMES[id]);
    return builtIn.concat(settings.customThemes || []);
  }

  function cloneSettings(input) {
    const source = input && typeof input === "object" ? input : {};
    const customThemes = cloneCustomThemes(source.customThemes);
    const allowed = knownThemeIds(customThemes);
    const siteRules = {};
    const rawRules = source.siteRules && typeof source.siteRules === "object" ? source.siteRules : {};
    Object.keys(rawRules).forEach((domain) => {
      const rule = rawRules[domain];
      if (!rule || typeof rule !== "object") return;
      const normalizedDomain = normalizeDomain(domain);
      if (!normalizedDomain) return;
      const mode = rule.mode === "on" || rule.mode === "off" || rule.mode === "auto"
        ? rule.mode
        : (rule.enabled === false ? "off" : "auto");
      siteRules[normalizedDomain] = {
        enabled: mode !== "off",
        theme: allowed.includes(rule.theme) ? rule.theme : null,
        ignoreDetectedDark: rule.ignoreDetectedDark === true,
        mode
      };
    });

    return {
      globalEnabled: source.globalEnabled !== false,
      followSystem: source.followSystem !== false,
      defaultTheme: allowed.includes(source.defaultTheme) ? source.defaultTheme : "dark",
      dimImages: source.dimImages === true,
      siteRules,
      customThemes,
      updatedAt: Number(source.updatedAt) || Date.now()
    };
  }

  function normalizeDomain(value) {
    if (!value || typeof value !== "string") return "";
    try {
      const trimmed = value.trim().toLowerCase();
      if (!trimmed) return "";
      if (trimmed.includes("://")) {
        return new URL(trimmed).hostname.replace(/^www\./, "");
      }
      return trimmed.replace(/^www\./, "").replace(/\/.*$/, "");
    } catch (_error) {
      return value.trim().toLowerCase().replace(/^www\./, "");
    }
  }

  function domainCandidates(hostname) {
    const host = normalizeDomain(hostname);
    if (!host) return [];
    const parts = host.split(".").filter(Boolean);
    const candidates = [host];
    for (let i = 1; i < parts.length - 1; i += 1) {
      candidates.push(parts.slice(i).join("."));
    }
    return candidates;
  }

  function findSiteRule(settings, hostname) {
    const rules = settings.siteRules || {};
    const candidates = domainCandidates(hostname);
    for (let i = 0; i < candidates.length; i += 1) {
      if (rules[candidates[i]]) {
        return { domain: candidates[i], rule: rules[candidates[i]] };
      }
    }
    return null;
  }

  function resolvePolicy(settings, hostname, prefersDark) {
    const safe = cloneSettings(settings);
    const match = findSiteRule(safe, hostname);
    const mode = match ? match.rule.mode : "auto";
    const siteEnabled = mode !== "off";
    const ignoreDetectedDark = Boolean(match && match.rule.ignoreDetectedDark);
    const themeId = (match && match.rule.theme) || safe.defaultTheme;
    const theme = themeById(safe, themeId);
    const systemAllows = mode === "on" ? true : (safe.followSystem ? Boolean(prefersDark) : true);
    const active = Boolean(safe.globalEnabled && siteEnabled && systemAllows);

    return {
      active,
      theme,
      themeId: theme.id,
      dimImages: safe.dimImages,
      siteEnabled,
      siteMode: mode,
      ignoreDetectedDark,
      globalEnabled: safe.globalEnabled,
      followSystem: safe.followSystem,
      matchedDomain: match ? match.domain : normalizeDomain(hostname),
      hasOverride: Boolean(match)
    };
  }

  root.NocturneShared = {
    THEME_IDS,
    THEMES,
    DEFAULT_SETTINGS,
    cloneSettings,
    normalizeDomain,
    domainCandidates,
    findSiteRule,
    resolvePolicy,
    themeById,
    availableThemes,
    normalizeCustomTheme
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
