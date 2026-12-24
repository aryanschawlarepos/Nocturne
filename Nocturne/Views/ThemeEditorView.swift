import SwiftUI

struct ThemeEditorView: View {
    @Environment(\.dismiss) private var dismiss
    @EnvironmentObject private var store: SettingsStore

    let existing: CustomTheme?

    @State private var name: String
    @State private var background: Color
    @State private var text: Color
    @State private var link: Color
    @State private var nocturnal: Bool

    init(existing: CustomTheme?) {
        self.existing = existing
        _name = State(initialValue: existing?.name ?? "")
        _background = State(initialValue: Color(hex: existing?.bg ?? "#121212"))
        _text = State(initialValue: Color(hex: existing?.text ?? "#F2F2F2"))
        _link = State(initialValue: Color(hex: existing?.link ?? "#8AB4F8"))
        _nocturnal = State(initialValue: existing?.nocturnal ?? false)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Name") {
                    TextField("Theme name", text: $name)
                }

                Section("Colors") {
                    ColorPicker("Background", selection: $background, supportsOpacity: false)
                    ColorPicker("Text", selection: $text, supportsOpacity: false)
                    ColorPicker("Links", selection: $link, supportsOpacity: false)
                }

                Section {
                    Toggle("Keep original text colors", isOn: $nocturnal)
                    Text("When this is on, Nocturne paints surfaces with your background color and leaves the page’s own text colors in place, lifting only text that would disappear.")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }

                Section("Preview") {
                    previewCard
                }
            }
            .navigationTitle(existing == nil ? "New Theme" : "Edit Theme")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") { save() }
                        .disabled(name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
        }
    }

    private var previewCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(name.isEmpty ? "Custom Theme" : name)
                .font(.headline)
                .foregroundStyle(nocturnal ? Color(hex: "#F2F2F2") : text)
            Text("Sample body text on your background.")
                .font(.subheadline)
                .foregroundStyle(nocturnal ? Color(hex: "#D0D0D0") : text.opacity(0.8))
            Text("Sample link")
                .font(.subheadline.weight(.medium))
                .foregroundStyle(link)
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(background, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
    }

    private func save() {
        var theme = CustomTheme.make(
            name: name,
            bg: background.nocturneHex(),
            text: text.nocturneHex(),
            link: link.nocturneHex(),
            nocturnal: nocturnal
        )
        if let existing {
            theme.id = existing.id
        }
        store.saveCustomTheme(theme)
        dismiss()
    }
}

#Preview {
    ThemeEditorView(existing: nil)
        .environmentObject(SettingsStore())
}
