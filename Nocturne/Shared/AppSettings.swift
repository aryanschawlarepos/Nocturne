import Foundation

enum ThemeID: String, Codable, CaseIterable, Identifiable {
    case dark
    case regularDark
    case trueBlack
    case darkGray
    case slate
    case nocturnal

    var id: String { rawValue }

    var displayName: String {
        switch self {
        case .dark: return "Dark"
        case .regularDark: return "Regular Dark"
        case .trueBlack: return "True Black"
        case .darkGray: return "Dark Gray"
        case .slate: return "Slate"
        case .nocturnal: return "Nocturnal"
        }
    }

    var backgroundHex: String {
        switch self {
        case .dark: return "#1C1C1E"
        case .regularDark: return "#1A1D21"
        case .trueBlack: return "#000000"
        case .darkGray: return "#121212"
        case .slate: return "#1E293B"
        case .nocturnal: return "#000000"
        }
    }

    var detail: String {
        switch self {
        case .dark: return "Regular dark mode"
        case .regularDark: return "Noir-style regular dark"
        case .trueBlack: return "#000000"
        case .darkGray: return "#121212"
        case .slate: return "#1E293B"
        case .nocturnal: return "Midnight black, original text color"
        }
    }
}

struct CustomTheme: Codable, Equatable, Identifiable {
    var id: String
    var name: String
    var bg: String
    var surface: String
    var elevated: String
    var text: String
    var muted: String
    var border: String
    var link: String
    var input: String
    var nocturnal: Bool

    static func make(
        name: String,
        bg: String,
        text: String,
        link: String,
        nocturnal: Bool
    ) -> CustomTheme {
        let background = CustomTheme.normalizedHex(bg, fallback: "#121212")
        let foreground = CustomTheme.normalizedHex(text, fallback: "#F2F2F2")
        return CustomTheme(
            id: "custom-\(UUID().uuidString.lowercased())",
            name: name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "Custom Theme" : name.trimmingCharacters(in: .whitespacesAndNewlines),
            bg: background,
            surface: CustomTheme.mix(background, toward: "#FFFFFF", amount: 0.08),
            elevated: CustomTheme.mix(background, toward: "#FFFFFF", amount: 0.14),
            text: foreground,
            muted: CustomTheme.mix(foreground, toward: background, amount: 0.35),
            border: CustomTheme.mix(background, toward: "#FFFFFF", amount: 0.18),
            link: CustomTheme.normalizedHex(link, fallback: "#8AB4F8"),
            input: CustomTheme.mix(background, toward: "#000000", amount: 0.12),
            nocturnal: nocturnal
        )
    }

    func asDictionary() -> [String: Any] {
        [
            "id": id,
            "name": name,
            "bg": bg,
            "surface": surface,
            "elevated": elevated,
            "text": text,
            "muted": muted,
            "border": border,
            "link": link,
            "input": input,
            "nocturnal": nocturnal
        ]
    }

    static func from(dictionary: [String: Any]) -> CustomTheme? {
        guard let id = dictionary["id"] as? String, !id.isEmpty else { return nil }
        let name = (dictionary["name"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
        let bg = normalizedHex(dictionary["bg"] as? String, fallback: "#121212")
        let text = normalizedHex(dictionary["text"] as? String, fallback: "#F2F2F2")
        return CustomTheme(
            id: id,
            name: (name?.isEmpty == false ? name! : "Custom Theme"),
            bg: bg,
            surface: normalizedHex(dictionary["surface"] as? String, fallback: mix(bg, toward: "#FFFFFF", amount: 0.08)),
            elevated: normalizedHex(dictionary["elevated"] as? String, fallback: mix(bg, toward: "#FFFFFF", amount: 0.14)),
            text: text,
            muted: normalizedHex(dictionary["muted"] as? String, fallback: mix(text, toward: bg, amount: 0.35)),
            border: normalizedHex(dictionary["border"] as? String, fallback: mix(bg, toward: "#FFFFFF", amount: 0.18)),
            link: normalizedHex(dictionary["link"] as? String, fallback: "#8AB4F8"),
            input: normalizedHex(dictionary["input"] as? String, fallback: mix(bg, toward: "#000000", amount: 0.12)),
            nocturnal: dictionary["nocturnal"] as? Bool ?? false
        )
    }

    static func normalizedHex(_ value: String?, fallback: String) -> String {
        guard var raw = value?.trimmingCharacters(in: .whitespacesAndNewlines).uppercased(), !raw.isEmpty else {
            return fallback.uppercased()
        }
        if raw.hasPrefix("#") { raw.removeFirst() }
        guard raw.count == 6, raw.allSatisfy(\.isHexDigit) else { return fallback.uppercased() }
        return "#\(raw)"
    }

    static func mix(_ hex: String, toward other: String, amount: Double) -> String {
        let a = rgb(hex)
        let b = rgb(other)
        let t = min(max(amount, 0), 1)
        let r = Int((Double(a.0) + (Double(b.0) - Double(a.0)) * t).rounded())
        let g = Int((Double(a.1) + (Double(b.1) - Double(a.1)) * t).rounded())
        let bl = Int((Double(a.2) + (Double(b.2) - Double(a.2)) * t).rounded())
        return String(format: "#%02X%02X%02X", r, g, bl)
    }

    private static func rgb(_ hex: String) -> (Int, Int, Int) {
        let cleaned = normalizedHex(hex, fallback: "#000000").dropFirst()
        let value = Int(cleaned, radix: 16) ?? 0
        return ((value >> 16) & 0xFF, (value >> 8) & 0xFF, value & 0xFF)
    }
}

struct ThemeDescriptor: Identifiable, Equatable {
    var id: String
    var name: String
    var backgroundHex: String
    var detail: String
    var isCustom: Bool
}

struct SiteRule: Codable, Equatable, Identifiable {
    var domain: String
    var enabled: Bool
    var theme: String?
    var ignoreDetectedDark: Bool
    var mode: String

    var id: String { domain }

    enum CodingKeys: String, CodingKey {
        case domain, enabled, theme, ignoreDetectedDark, mode
    }

    init(domain: String, enabled: Bool, theme: String?, ignoreDetectedDark: Bool = false, mode: String? = nil) {
        self.domain = domain
        self.theme = theme
        self.ignoreDetectedDark = ignoreDetectedDark
        self.mode = SiteRule.normalizedMode(mode, enabled: enabled)
        self.enabled = self.mode != "off"
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        domain = try container.decode(String.self, forKey: .domain)
        let decodedEnabled = try container.decodeIfPresent(Bool.self, forKey: .enabled) ?? true
        theme = try container.decodeIfPresent(String.self, forKey: .theme)
        ignoreDetectedDark = try container.decodeIfPresent(Bool.self, forKey: .ignoreDetectedDark) ?? false
        mode = SiteRule.normalizedMode(try container.decodeIfPresent(String.self, forKey: .mode), enabled: decodedEnabled)
        enabled = mode != "off"
    }

    static func normalizedMode(_ mode: String?, enabled: Bool) -> String {
        switch mode {
        case "on", "off", "auto":
            return mode!
        default:
            return enabled ? "auto" : "off"
        }
    }

    mutating func setMode(_ next: String) {
        mode = SiteRule.normalizedMode(next, enabled: next != "off")
        enabled = mode != "off"
    }
}

struct AppSettings: Codable, Equatable {
    var globalEnabled: Bool
    var followSystem: Bool
    var defaultTheme: String
    var dimImages: Bool
    var siteRules: [String: SiteRule]
    var customThemes: [CustomTheme]
    var updatedAt: Double

    static let `default` = AppSettings(
        globalEnabled: true,
        followSystem: true,
        defaultTheme: ThemeID.dark.rawValue,
        dimImages: false,
        siteRules: [:],
        customThemes: [],
        updatedAt: Date().timeIntervalSince1970
    )

    var exceptionList: [SiteRule] {
        siteRules.values.sorted { $0.domain.localizedCaseInsensitiveCompare($1.domain) == .orderedAscending }
    }

    var availableThemes: [ThemeDescriptor] {
        let builtIn = ThemeID.allCases.map {
            ThemeDescriptor(id: $0.rawValue, name: $0.displayName, backgroundHex: $0.backgroundHex, detail: $0.detail, isCustom: false)
        }
        let custom = customThemes.map {
            ThemeDescriptor(
                id: $0.id,
                name: $0.name,
                backgroundHex: $0.bg,
                detail: $0.nocturnal ? "Custom nocturnal theme" : $0.bg,
                isCustom: true
            )
        }
        return builtIn + custom
    }

    func isKnownTheme(_ id: String?) -> Bool {
        guard let id, !id.isEmpty else { return false }
        return ThemeID(rawValue: id) != nil || customThemes.contains(where: { $0.id == id })
    }

    func themeName(for id: String?) -> String {
        guard let id else { return "Global default" }
        if let builtIn = ThemeID(rawValue: id) { return builtIn.displayName }
        return customThemes.first(where: { $0.id == id })?.name ?? "Custom theme"
    }

    mutating func touch() {
        updatedAt = Date().timeIntervalSince1970
    }

    mutating func sanitizeThemeReferences() {
        if !isKnownTheme(defaultTheme) {
            defaultTheme = ThemeID.dark.rawValue
        }
        for (domain, rule) in siteRules {
            if let theme = rule.theme, !isKnownTheme(theme) {
                var next = rule
                next.theme = nil
                siteRules[domain] = next
            }
        }
    }

    func asDictionary() -> [String: Any] {
        var rules: [String: Any] = [:]
        for (domain, rule) in siteRules {
            var payload: [String: Any] = [
                "domain": rule.domain,
                "enabled": rule.enabled,
                "ignoreDetectedDark": rule.ignoreDetectedDark,
                "mode": rule.mode
            ]
            if let theme = rule.theme {
                payload["theme"] = theme
            } else {
                payload["theme"] = NSNull()
            }
            rules[domain] = payload
        }

        return [
            "globalEnabled": globalEnabled,
            "followSystem": followSystem,
            "defaultTheme": defaultTheme,
            "dimImages": dimImages,
            "siteRules": rules,
            "customThemes": customThemes.map { $0.asDictionary() },
            "updatedAt": updatedAt
        ]
    }

    static func from(dictionary: [String: Any]?) -> AppSettings {
        guard let dictionary else { return .default }

        var settings = AppSettings.default
        if let value = dictionary["globalEnabled"] as? Bool {
            settings.globalEnabled = value
        }
        if let value = dictionary["followSystem"] as? Bool {
            settings.followSystem = value
        }
        if let raw = dictionary["defaultTheme"] as? String, !raw.isEmpty {
            settings.defaultTheme = raw
        }
        if let value = dictionary["dimImages"] as? Bool {
            settings.dimImages = value
        }
        if let value = dictionary["updatedAt"] as? Double {
            settings.updatedAt = value
        } else if let value = dictionary["updatedAt"] as? Int {
            settings.updatedAt = Double(value)
        }

        if let rawThemes = dictionary["customThemes"] as? [[String: Any]] {
            settings.customThemes = rawThemes.compactMap(CustomTheme.from(dictionary:))
        } else if let rawThemes = dictionary["customThemes"] as? [Any] {
            settings.customThemes = rawThemes.compactMap { item in
                guard let payload = item as? [String: Any] else { return nil }
                return CustomTheme.from(dictionary: payload)
            }
        }

        if let rawRules = dictionary["siteRules"] as? [String: Any] {
            var parsed: [String: SiteRule] = [:]
            for (domain, raw) in rawRules {
                guard let payload = raw as? [String: Any] else { continue }
                let normalized = SharedSettingsStore.normalizeDomain(domain)
                guard !normalized.isEmpty else { continue }
                let enabled = payload["enabled"] as? Bool ?? true
                let themeRaw = payload["theme"] as? String
                let ignoreDetectedDark = payload["ignoreDetectedDark"] as? Bool ?? false
                let mode = payload["mode"] as? String
                parsed[normalized] = SiteRule(
                    domain: normalized,
                    enabled: enabled,
                    theme: themeRaw,
                    ignoreDetectedDark: ignoreDetectedDark,
                    mode: mode
                )
            }
            settings.siteRules = parsed
        }

        settings.sanitizeThemeReferences()
        return settings
    }

    enum CodingKeys: String, CodingKey {
        case globalEnabled, followSystem, defaultTheme, dimImages, siteRules, customThemes, updatedAt
    }

    init(
        globalEnabled: Bool,
        followSystem: Bool,
        defaultTheme: String,
        dimImages: Bool,
        siteRules: [String: SiteRule],
        customThemes: [CustomTheme],
        updatedAt: Double
    ) {
        self.globalEnabled = globalEnabled
        self.followSystem = followSystem
        self.defaultTheme = defaultTheme
        self.dimImages = dimImages
        self.siteRules = siteRules
        self.customThemes = customThemes
        self.updatedAt = updatedAt
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        globalEnabled = try container.decodeIfPresent(Bool.self, forKey: .globalEnabled) ?? true
        followSystem = try container.decodeIfPresent(Bool.self, forKey: .followSystem) ?? true
        defaultTheme = try container.decodeIfPresent(String.self, forKey: .defaultTheme) ?? ThemeID.dark.rawValue
        dimImages = try container.decodeIfPresent(Bool.self, forKey: .dimImages) ?? false
        siteRules = try container.decodeIfPresent([String: SiteRule].self, forKey: .siteRules) ?? [:]
        customThemes = try container.decodeIfPresent([CustomTheme].self, forKey: .customThemes) ?? []
        updatedAt = try container.decodeIfPresent(Double.self, forKey: .updatedAt) ?? Date().timeIntervalSince1970
        sanitizeThemeReferences()
    }
}
