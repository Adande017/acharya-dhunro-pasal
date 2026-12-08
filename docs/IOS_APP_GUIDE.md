# iOS App Guide — Acharya Dhunro Pasal & Dhungro Rider

Because Apple requires **macOS + Xcode** (and an Apple Developer membership for App Store / TestFlight signing) to compile native `.ipa` binaries, iOS delivery is supported in two ways:

## 1. Instant iPhone Install (Works Today, \$0 Apple Fee)

Both apps ship with complete iOS standalone PWA manifests (`manifest.webmanifest`) and Apple Web App meta tags (`apple-mobile-web-app-capable`, `apple-touch-icon`, `viewport-fit=cover`).

1. Open the website in **Safari** on an iPhone or iPad.
2. Tap **Share** (bottom center icon).
3. Tap **Add to Home Screen** → **Add**.
4. Launches full-screen with the golden Acharya Dhunro Pasal icon, notch safe-area support, touch gestures, camera QR scanning, and pre-ordering.

## 2. Native Xcode `.ipa` Build (Capacitor iOS)

Both projects include ready-to-build Capacitor iOS configs (`capacitor.config.json`), privacy permission templates (`ios-template/Info.plist.additions.xml`), and macOS cloud build workflows:

- **Shop App Workflow:** `.github/workflows/build-ios.yml` (`com.acharya.dhunropasal`)
- **Rider App Workflow:** `dhunro-rider-app/.github/workflows/build-rider-ios.yml` (`com.acharya.dhunrorider`)

### Building locally on a Mac
```bash
npm ci
VITE_BASE_PATH="./" npm run build
npm install --no-save @capacitor/core @capacitor/cli @capacitor/ios
npx cap add ios
npx cap sync ios
npx cap open ios
```
Then merge `ios-template/Info.plist.additions.xml` into `ios/App/App/Info.plist`, pick your Apple Developer Team in Xcode **Signing & Capabilities**, and press **Product → Archive** to upload to **TestFlight / App Store**.
