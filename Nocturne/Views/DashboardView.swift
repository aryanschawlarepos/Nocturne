import SwiftUI

struct DashboardView: View {
    @EnvironmentObject private var store: SettingsStore

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                header

                if !store.onboardingCompleted {
                    OnboardingView()
                }

                controls
                ThemePickerView()
                CustomThemesView()
                SiteExceptionsView()
            }
            .padding(20)
        }
        .background(Color(hex: "#0C0E14").ignoresSafeArea())
        .navigationTitle("Nocturne")
        .navigationBarTitleDisplayMode(.inline)
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("Dark mode for sites that never shipped one.")
                .font(.title2.weight(.semibold))
            Text("Nocturne remaps light surfaces, leaves photos alone, and can switch into Nocturnal: midnight black everywhere except the page’s text color.")
                .font(.subheadline)
                .foregroundStyle(.secondary)
        }
    }

    private var controls: some View {
        VStack(alignment: .leading, spacing: 14) {
            Toggle("Enable Nocturne", isOn: Binding(
                get: { store.settings.globalEnabled },
                set: { store.setGlobalEnabled($0) }
            ))
            Toggle("Follow system appearance", isOn: Binding(
                get: { store.settings.followSystem },
                set: { store.setFollowSystem($0) }
            ))
            Toggle("Dim images at night", isOn: Binding(
                get: { store.settings.dimImages },
                set: { store.setDimImages($0) }
            ))
            Text("System appearance uses Safari’s prefers-color-scheme setting. Image dimming applies a light brightness filter to photos and video.")
                .font(.caption)
                .foregroundStyle(.secondary)
        }
        .padding(18)
        .background(Color.white.opacity(0.04), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
}

#Preview {
    NavigationStack {
        DashboardView()
    }
    .environmentObject(SettingsStore())
    .preferredColorScheme(.dark)
}
