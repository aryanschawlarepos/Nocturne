import SwiftUI
import UIKit

struct ThemeSwatch: View {
    let theme: ThemeDescriptor
    var selected: Bool = false

    var body: some View {
        HStack(spacing: 12) {
            Circle()
                .fill(Color(hex: theme.backgroundHex))
                .frame(width: 22, height: 22)
                .overlay {
                    Circle().strokeBorder(.white.opacity(0.18), lineWidth: 1)
                }
            VStack(alignment: .leading, spacing: 2) {
                Text(theme.name)
                    .font(.body.weight(.medium))
                Text(theme.detail)
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            Spacer()
            if selected {
                Image(systemName: "checkmark.circle.fill")
                    .foregroundStyle(Color.accentColor)
            }
        }
        .padding(.vertical, 4)
    }
}

extension Color {
    init(hex: String) {
        let cleaned = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var value: UInt64 = 0
        Scanner(string: cleaned).scanHexInt64(&value)
        let red = Double((value >> 16) & 0xFF) / 255
        let green = Double((value >> 8) & 0xFF) / 255
        let blue = Double(value & 0xFF) / 255
        self.init(.sRGB, red: red, green: green, blue: blue, opacity: 1)
    }

    func nocturneHex() -> String {
        #if canImport(UIKit)
        let uiColor = UIColor(self)
        var red: CGFloat = 0
        var green: CGFloat = 0
        var blue: CGFloat = 0
        var alpha: CGFloat = 0
        uiColor.getRed(&red, green: &green, blue: &blue, alpha: &alpha)
        return String(
            format: "#%02X%02X%02X",
            Int((red * 255).rounded()),
            Int((green * 255).rounded()),
            Int((blue * 255).rounded())
        )
        #else
        return "#121212"
        #endif
    }
}
