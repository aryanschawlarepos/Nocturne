import Foundation

enum SharedSettingsStore {
    static var defaults: UserDefaults? {
        UserDefaults(suiteName: AppGroup.identifier)
    }

    static func load() -> AppSettings {
        guard let defaults else { return .default }
        if let data = defaults.data(forKey: AppGroup.settingsKey) {
            do {
                return try JSONDecoder().decode(AppSettings.self, from: data)
            } catch {
                if let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
                    return AppSettings.from(dictionary: object)
                }
            }
        }
        return .default
    }

    @discardableResult
    static func save(_ settings: AppSettings) -> AppSettings {
        var next = settings
        next.touch()
        guard let defaults else { return next }
        do {
            let data = try JSONEncoder().encode(next)
            defaults.set(data, forKey: AppGroup.settingsKey)
            defaults.synchronize()
        } catch {
            // Keep the in-memory value even if persistence fails.
        }
        return next
    }

    static func normalizeDomain(_ value: String) -> String {
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !trimmed.isEmpty else { return "" }
        if let url = URL(string: trimmed), let host = url.host, trimmed.contains("://") {
            return stripWWW(host)
        }
        let host = trimmed.split(separator: "/").first.map(String.init) ?? trimmed
        return stripWWW(host)
    }

    static func stripWWW(_ host: String) -> String {
        host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
    }

    static func onboardingCompleted() -> Bool {
        defaults?.bool(forKey: AppGroup.onboardingKey) ?? false
    }

    static func setOnboardingCompleted(_ completed: Bool) {
        defaults?.set(completed, forKey: AppGroup.onboardingKey)
        defaults?.synchronize()
    }
}
