import Foundation
import SafariServices
import os.log

final class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {
    private let logger = Logger(subsystem: "com.nocturne.safari.Extension", category: "native-messaging")

    func beginRequest(with context: NSExtensionContext) {
        let item = context.inputItems.first as? NSExtensionItem
        let message = item?.userInfo?[SFExtensionMessageKey]

        if #available(iOS 17.0, *) {
            if let profile = item?.userInfo?[SFExtensionProfileKey] as? UUID {
                logger.debug("Safari profile \(profile.uuidString, privacy: .public)")
            }
        }

        let responsePayload = handle(message: message)
        let response = NSExtensionItem()
        response.userInfo = [SFExtensionMessageKey: responsePayload]
        context.completeRequest(returningItems: [response], completionHandler: nil)
    }

    private func handle(message: Any?) -> [String: Any] {
        guard let payload = message as? [String: Any], let type = payload["type"] as? String else {
            return failure("The extension sent an unreadable message.")
        }

        switch type {
        case "getSettings":
            return success(settings: SharedSettingsStore.load())

        case "setSettings":
            let incoming = AppSettings.from(dictionary: payload["settings"] as? [String: Any])
            let saved = SharedSettingsStore.save(incoming)
            return success(settings: saved)

        case "patchSettings":
            var settings = SharedSettingsStore.load()
            let patch = payload["patch"] as? [String: Any] ?? payload
            if let value = patch["globalEnabled"] as? Bool {
                settings.globalEnabled = value
            }
            if let value = patch["followSystem"] as? Bool {
                settings.followSystem = value
            }
            if let value = patch["dimImages"] as? Bool {
                settings.dimImages = value
            }
            if let theme = patch["defaultTheme"] as? String, settings.isKnownTheme(theme) {
                settings.defaultTheme = theme
            }
            let saved = SharedSettingsStore.save(settings)
            return success(settings: saved)

        case "saveCustomTheme":
            guard let raw = payload["theme"] as? [String: Any], var theme = CustomTheme.from(dictionary: raw) else {
                return failure("A custom theme is required.")
            }
            var settings = SharedSettingsStore.load()
            if theme.id.isEmpty || ThemeID(rawValue: theme.id) != nil {
                theme.id = "custom-\(UUID().uuidString.lowercased())"
            }
            if let index = settings.customThemes.firstIndex(where: { $0.id == theme.id }) {
                settings.customThemes[index] = theme
            } else {
                settings.customThemes.append(theme)
            }
            let saved = SharedSettingsStore.save(settings)
            return success(settings: saved)

        case "deleteCustomTheme":
            guard let id = payload["id"] as? String, !id.isEmpty else {
                return failure("A custom theme id is required.")
            }
            var settings = SharedSettingsStore.load()
            settings.customThemes.removeAll { $0.id == id }
            settings.sanitizeThemeReferences()
            let saved = SharedSettingsStore.save(settings)
            return success(settings: saved)

        case "setSiteRule":
            guard let rawDomain = payload["domain"] as? String else {
                return failure("A site domain is required.")
            }
            let domain = SharedSettingsStore.normalizeDomain(rawDomain)
            guard !domain.isEmpty else {
                return failure("A site domain is required.")
            }

            var settings = SharedSettingsStore.load()
            let existing = settings.siteRules[domain]
            let enabled = payload["enabled"] as? Bool ?? existing?.enabled ?? true
            let themeRaw = payload["theme"] as? String
            let theme: String?
            if payload.keys.contains("theme") {
                theme = settings.isKnownTheme(themeRaw) ? themeRaw : nil
            } else {
                theme = existing?.theme
            }
            let ignoreDetectedDark = payload["ignoreDetectedDark"] as? Bool ?? existing?.ignoreDetectedDark ?? false
            let mode: String
            if let rawMode = payload["mode"] as? String {
                mode = SiteRule.normalizedMode(rawMode, enabled: enabled)
            } else if payload["enabled"] as? Bool == false {
                mode = "off"
            } else if existing?.mode == "on" && enabled {
                mode = "on"
            } else {
                mode = enabled ? "auto" : "off"
            }
            settings.siteRules[domain] = SiteRule(
                domain: domain,
                enabled: mode != "off",
                theme: theme,
                ignoreDetectedDark: ignoreDetectedDark,
                mode: mode
            )
            let saved = SharedSettingsStore.save(settings)
            return success(settings: saved)

        case "removeSiteRule":
            guard let rawDomain = payload["domain"] as? String else {
                return failure("A site domain is required.")
            }
            let domain = SharedSettingsStore.normalizeDomain(rawDomain)
            var settings = SharedSettingsStore.load()
            settings.siteRules.removeValue(forKey: domain)
            let saved = SharedSettingsStore.save(settings)
            return success(settings: saved)

        default:
            return failure("Unknown message type: \(type)")
        }
    }

    private func success(settings: AppSettings) -> [String: Any] {
        [
            "ok": true,
            "settings": settings.asDictionary()
        ]
    }

    private func failure(_ message: String) -> [String: Any] {
        logger.error("\(message, privacy: .public)")
        return [
            "ok": false,
            "error": message,
            "settings": SharedSettingsStore.load().asDictionary()
        ]
    }
}
