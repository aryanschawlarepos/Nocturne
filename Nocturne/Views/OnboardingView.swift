import SwiftUI

struct OnboardingView: View {
    @EnvironmentObject private var store: SettingsStore

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Turn on Nocturne in Safari")
                .font(.title3.weight(.semibold))
            Text("iOS keeps Safari extensions off until you allow them. After you install this app, enable Nocturne and give it access to websites.")
                .font(.subheadline)
                .foregroundStyle(.secondary)

            VStack(alignment: .leading, spacing: 10) {
                instruction(number: "1", text: "Open Settings, then Apps, then Safari, then Extensions.")
                instruction(number: "2", text: "Turn on Nocturne.")
                instruction(number: "3", text: "Tap Nocturne and allow it for All Websites, or pick specific sites.")
                instruction(number: "4", text: "In Safari, open a page and use the extensions button to configure Nocturne, create themes, or toggle this site.")
            }

            Button("I’ve enabled the extension") {
                store.completeOnboarding()
            }
            .buttonStyle(.borderedProminent)
        }
        .padding(18)
        .background(.thinMaterial, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private func instruction(number: String, text: String) -> some View {
        HStack(alignment: .top, spacing: 10) {
            Text(number)
                .font(.caption.weight(.bold))
                .frame(width: 22, height: 22)
                .background(Color.accentColor.opacity(0.2), in: Circle())
            Text(text)
                .font(.subheadline)
        }
    }
}

#Preview {
    OnboardingView()
        .environmentObject(SettingsStore())
        .padding()
        .preferredColorScheme(.dark)
}
