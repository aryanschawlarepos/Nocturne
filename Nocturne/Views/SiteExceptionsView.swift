import SwiftUI

struct SiteExceptionsView: View {
    @EnvironmentObject private var store: SettingsStore

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Per-site exceptions")
                .font(.headline)
            Text("Sites you disable or give a custom theme in the Safari popup appear here.")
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
                    Text(rule.enabled ? store.settings.themeName(for: rule.theme) : "Disabled")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                Spacer()
                Button("Remove", role: .destructive) {
                    store.removeRule(domain: rule.domain)
                }
                .font(.caption)
            }

            Toggle("Enabled on this site", isOn: Binding(
                get: { rule.enabled },
                set: { enabled in
                    var next = rule
                    next.enabled = enabled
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
}

#Preview {
    SiteExceptionsView()
        .environmentObject(SettingsStore())
        .padding()
        .preferredColorScheme(.dark)
}
