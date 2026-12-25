# Nocturne

Nocturne is an iOS 17+ Safari Web Extension that applies a smart dark theme to websites that do not provide one. A SwiftUI companion app stores global settings and per-site exceptions. The extension remaps light backgrounds and dark text from computed styles instead of applying a global `filter: invert(1)`.

## Project layout

```
Nocturne/
├── Nocturne.xcodeproj/
├── Nocturne/                              SwiftUI host app
│   ├── NocturneApp.swift
│   ├── ContentView.swift
│   ├── Info.plist
│   ├── Nocturne.entitlements
│   ├── Assets.xcassets/
│   ├── Shared/                            Compiled into the app and the extension
│   │   ├── AppGroup.swift
│   │   ├── AppSettings.swift
│   │   └── SharedSettingsStore.swift
│   ├── Store/SettingsStore.swift
│   └── Views/
│       ├── DashboardView.swift
│       ├── OnboardingView.swift
│       ├── ThemePickerView.swift
│       ├── CustomThemesView.swift
│       ├── ThemeEditorView.swift
│       ├── SiteExceptionsView.swift
│       └── ThemeSwatch.swift
├── Nocturne Extension/                    Safari Web Extension target
│   ├── SafariWebExtensionHandler.swift
│   ├── Info.plist
│   ├── Nocturne_Extension.entitlements
│   └── Resources/
│       ├── manifest.json
│       ├── background.js
│       ├── shared.js
│       ├── content.js
│       ├── content.css
│       ├── popup.html
│       ├── popup.js
│       ├── popup.css
│       └── images/
└── README.md
```

## How the pieces talk

iOS sandboxes the host app, the native extension handler, and Safari’s JavaScript separately.

1. The SwiftUI app reads and writes `UserDefaults(suiteName: "group.com.nocturne.safari")`.
2. Safari popup and background scripts call `browser.runtime.sendNativeMessage`.
3. `SafariWebExtensionHandler` reads or updates the same App Group and returns JSON.
4. The background worker copies that JSON into `browser.storage.local` so `content.js` can paint at `document_start`.

Content scripts cannot call `sendNativeMessage`. On iOS the host app also cannot push messages into the extension, so the extension pulls the latest App Group settings whenever a page loads, the popup opens, or Safari returns to the foreground.

The manifest declares both `background.service_worker` and `background.scripts`. Safari currently prefers the background-script form, and that fallback keeps the worker alive on device.

## Configure App Groups and bundle IDs in Xcode

Use a Mac with Xcode 15 or newer. This Windows workspace cannot compile or sign the iOS targets.

1. Open `Nocturne.xcodeproj`.
2. Select the project, then each target, and set your **Team**.
3. Confirm the bundle identifiers:
   - App: `com.nocturne.safari`
   - Extension: `com.nocturne.safari.Extension`
   - The extension identifier must stay prefixed by the app identifier.
4. If you change the identifiers, update all of the following together:
   - Both targets’ `PRODUCT_BUNDLE_IDENTIFIER`
   - App Group `group.com.nocturne.safari` in both `.entitlements` files and `AppGroup.swift`
   - Optional: `NATIVE_APP_ID` in `background.js` (Safari ignores this string and always routes to the containing app)
5. In the Apple Developer portal, register:
   - App ID `com.nocturne.safari`
   - App ID `com.nocturne.safari.Extension`
   - App Group `group.com.nocturne.safari`
6. Enable the **App Groups** capability on **both** targets and check `group.com.nocturne.safari`. The entitlements files in this repo already contain that group.
7. Use the same Team for both targets. Automatic signing must embed the App Group in both provisioning profiles. A missing group on either profile is the usual reason `UserDefaults(suiteName:)` returns `nil` on a physical iPhone.
8. Connect the iPhone, select the **Nocturne** scheme, and run.
9. On the phone: **Settings → Apps → Safari → Extensions → Nocturne**. Turn the extension on and allow **All Websites**.
10. Open Safari, visit a light site, and use the extensions button to configure Nocturne: global toggles, default theme, custom themes, and per-site overrides.

If native messaging fails after a bundle ID change, delete the app from the phone, clean the build folder, and reinstall so iOS regenerates the extension registration.

## Behavior notes

- Default policy follows `prefers-color-scheme: dark`. The default theme is **Dark**, a regular charcoal dark mode. **Regular Dark** recreates Noir’s default Dark look: a balanced charcoal canvas with soft light text.
- Custom themes can be deleted in the companion app or from the Safari popup. Built-in themes stay in the list.
- Sites that declare `color-scheme: dark` or already paint a background with luminance below `0.25` are left alone, unless Nocturnal is selected or the site has **Ignore Built-In Dark Mode** turned on. That override is for pages another extension already darkened.
- In Safari, each site can be set to Auto, Always, or Never. Auto follows the default settings, Always applies dark mode even in light appearance, and Never leaves that site alone.
- Nocturnal paints every non-media surface midnight black and keeps the site’s own text colors. Text that would disappear on black is lifted in lightness while keeping its original hue.
- Images, video, canvas, and SVG stay un-inverted. The optional dimming toggle applies `brightness(0.85)` to images and video.
- Per-site rules are stored by registrable hostname (`www` is stripped) and sync between the Safari popup and the host app through the App Group.
- Custom themes can be created or deleted in the companion app or on the Safari extension popup. Both surfaces write the same App Group settings, so a change in Safari shows up in the app the next time it becomes active.
