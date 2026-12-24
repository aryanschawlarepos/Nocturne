import SwiftUI

struct ThemePickerView: View {
    @EnvironmentObject private var store: SettingsStore

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Default theme")
                .font(.headline)
            Text("Used on every site that does not have its own override. Built-in themes and any themes you create both appear here and in Safari.")
                .font(.subheadline)
                .foregroundStyle(.secondary)

            ForEach(store.settings.availableThemes) { theme in
                Button {
                    store.setDefaultTheme(theme.id)
                } label: {
                    ThemeSwatch(theme: theme, selected: store.settings.defaultTheme == theme.id)
                }
                .buttonStyle(.plain)
            }
        }
        .padding(18)
        .background(Color.white.opacity(0.04), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
}

#Preview {
    ThemePickerView()
        .environmentObject(SettingsStore())
        .padding()
        .preferredColorScheme(.dark)
}
