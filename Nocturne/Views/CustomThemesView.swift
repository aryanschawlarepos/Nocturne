import SwiftUI

struct CustomThemesView: View {
    @EnvironmentObject private var store: SettingsStore
    @State private var editorTheme: CustomTheme?
    @State private var showingNewTheme = false

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("Your themes")
                    .font(.headline)
                Spacer()
                Button("New theme") {
                    showingNewTheme = true
                }
                .font(.subheadline.weight(.semibold))
            }

            Text("Create a palette in the app, then choose it here or from the Safari extension screen.")
                .font(.subheadline)
                .foregroundStyle(.secondary)

            if store.settings.customThemes.isEmpty {
                Text("No custom themes yet.")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .padding(.vertical, 6)
            } else {
                ForEach(store.settings.customThemes) { theme in
                    HStack(spacing: 12) {
                        Button {
                            store.setDefaultTheme(theme.id)
                        } label: {
                            ThemeSwatch(
                                theme: ThemeDescriptor(
                                    id: theme.id,
                                    name: theme.name,
                                    backgroundHex: theme.bg,
                                    detail: theme.nocturnal ? "Custom nocturnal theme" : theme.bg,
                                    isCustom: true
                                ),
                                selected: store.settings.defaultTheme == theme.id
                            )
                        }
                        .buttonStyle(.plain)

                        Button("Edit") {
                            editorTheme = theme
                        }
                        .font(.caption)

                        Button("Delete", role: .destructive) {
                            store.deleteCustomTheme(id: theme.id)
                        }
                        .font(.caption.weight(.semibold))
                        .accessibilityLabel("Delete \(theme.name)")
                    }
                }
            }
        }
        .padding(18)
        .background(Color.white.opacity(0.04), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .sheet(isPresented: $showingNewTheme) {
            ThemeEditorView(existing: nil)
                .environmentObject(store)
        }
        .sheet(item: $editorTheme) { theme in
            ThemeEditorView(existing: theme)
                .environmentObject(store)
        }
    }
}

#Preview {
    CustomThemesView()
        .environmentObject(SettingsStore())
        .padding()
        .preferredColorScheme(.dark)
}
