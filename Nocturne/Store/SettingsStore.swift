import Combine
import Foundation
import SwiftUI

@MainActor
final class SettingsStore: ObservableObject {
    @Published var settings: AppSettings
    @Published var onboardingCompleted: Bool
    @Published var searchText: String = ""

    init() {
        settings = SharedSettingsStore.load()
        onboardingCompleted = SharedSettingsStore.onboardingCompleted()
    }

    var filteredExceptions: [SiteRule] {
        let query = searchText.trimmingCharacters(in: .whitespacesAndNewlines)
        let rules = settings.exceptionList.filter { rule in
            rule.enabled == false || rule.mode != "auto" || rule.theme != nil || rule.ignoreDetectedDark
        }
        guard !query.isEmpty else { return rules }
        return rules.filter { $0.domain.localizedCaseInsensitiveContains(query) }
    }

    func reload() {
        settings = SharedSettingsStore.load()
        onboardingCompleted = SharedSettingsStore.onboardingCompleted()
    }

    func setGlobalEnabled(_ enabled: Bool) {
        settings.globalEnabled = enabled
        persist()
    }

    func setFollowSystem(_ enabled: Bool) {
        settings.followSystem = enabled
        persist()
    }

    func setDefaultTheme(_ theme: String) {
        guard settings.isKnownTheme(theme) else { return }
        settings.defaultTheme = theme
        persist()
    }

    func setDimImages(_ enabled: Bool) {
        settings.dimImages = enabled
        persist()
    }

    func updateRule(_ rule: SiteRule) {
        settings.siteRules[rule.domain] = rule
        persist()
    }

    func removeRule(domain: String) {
        settings.siteRules.removeValue(forKey: domain)
        persist()
    }

    func saveCustomTheme(_ theme: CustomTheme) {
        if let index = settings.customThemes.firstIndex(where: { $0.id == theme.id }) {
            settings.customThemes[index] = theme
        } else {
            settings.customThemes.append(theme)
        }
        persist()
    }

    func deleteCustomTheme(id: String) {
        settings.customThemes.removeAll { $0.id == id }
        settings.sanitizeThemeReferences()
        persist()
    }

    func completeOnboarding() {
        onboardingCompleted = true
        SharedSettingsStore.setOnboardingCompleted(true)
    }

    private func persist() {
        settings.sanitizeThemeReferences()
        settings = SharedSettingsStore.save(settings)
    }
}
