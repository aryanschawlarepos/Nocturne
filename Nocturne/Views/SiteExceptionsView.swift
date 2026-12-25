import SwiftUI

struct SiteExceptionsView: View {
    @EnvironmentObject private var store: SettingsStore

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Per-site exceptions")
                .font(.headline)
            Text("Sites you disable, give a custom theme, or force past another extension’s dark mode appear here.")
                .font(.subheadline)
                .foregroundStyle(.secondary)

            TextField("Search domains", text: $store.searchText)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .padding(10)
                .background(Color.white.opacity(0.06), in: RoundedRectangle(cornerRadius: 10, style: .continuous))

            if store.filteredExceptions.isEmpty {
                Text(store.searchText.isEmpty ? "No site exceptions yet." : "No domains match that search.")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .padding(.vertical, 8)
            } else {
                ForEach(store.filteredExceptions) { rule in
                    exceptionRow(rule)
                    Divider().opacity(0.2)
                }
            }
        }
        .padding(18)
        .background(Color.white.opacity(0.04), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    @ViewBuilder
    private func exceptionRow(_ rule: SiteRule) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text(rule.domain)
                        .font(.body.weight(.medium))
                    Text(exceptionDetail(rule))
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                Spacer()
                Button("Remove", role: .destructive) {
                    store.removeRule(domain: rule.domain)
                }
                .font(.caption)
            }

            Picker("This website", selection: Binding(
                get: { rule.mode },
                set: { mode in
                    var next = rule
                    next.setMode(mode)
                    store.updateRule(next)
                }
            )) {
                Text("Auto").tag("auto")
                Text("Always").tag("on")
                Text("Never").tag("off")
            }
            .pickerStyle(.segmented)

            Toggle("Ignore detected dark mode", isOn: Binding(
                get: { rule.ignoreDetectedDark },
                set: { ignore in
                    var next = rule
                    next.ignoreDetectedDark = ignore
                    store.updateRule(next)
                }
            ))

            Picker("Theme", selection: Binding(
                get: { rule.theme },
                set: { theme in
                    var next = rule
                    next.theme = theme
                    store.updateRule(next)
                }
            )) {
                Text("Global default").tag(Optional<String>.none)
                ForEach(store.settings.availableThemes) { theme in
                    Text(theme.name).tag(Optional(theme.id))
                }
            }
            .pickerStyle(.menu)
        }
        .padding(.vertical, 6)
    }

    private func exceptionDetail(_ rule: SiteRule) -> String {
        if rule.mode == "off" || !rule.enabled { return "Never" }
        var parts = [rule.mode == "on" ? "Always" : "Auto", store.settings.themeName(for: rule.theme)]
        if rule.ignoreDetectedDark {
            parts.append("Ignores detected dark mode")
        }
        return parts.joined(separator: ", ")
    }
}

#Preview {
    SiteExceptionsView()
        .environmentObject(SettingsStore())
        .padding()
        .preferredColorScheme(.dark)
}
