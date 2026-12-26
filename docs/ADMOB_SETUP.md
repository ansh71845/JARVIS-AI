# J.A.R.V.I.S. Android ads setup

## Cost and behavior

The Android integration uses Google's current GMA Next-Gen SDK (ads-mobile-sdk 1.7.0) and User Messaging Platform (UMP 4.0.0). The Next-Gen SDK is Google's preferred Android SDK; the older Mobile Ads SDK is now the legacy line. The SDKs and this local bridge do not require a paid subscription. Google controls ad availability and publisher revenue; an ad impression is not guaranteed to earn money.

Ads use one standard anchored adaptive banner on the J.A.R.V.I.S. home screen after the system finishes booting and Google consent permits a request. There is no separate advertising screen or ad-only section. The banner is clearly identifiable as advertising by the Google ad creative, remains separated from navigation and action controls, and is hidden while an AI conversation is active, the System & Privacy modal or private communication workflows are open, or the power overlay is visible. The standard anchored adaptive format is used instead of the taller large-banner format. The native view reserves space only after an ad has actually loaded, so a no-fill response does not leave an empty strip. GMA Next-Gen load callbacks run on a background thread; all Android view changes are dispatched to the UI thread. A 15-second request timeout removes the pending view and restores the original WebView layout.

Ad requests use the SDK's TEEN age treatment, non-personalized publisher privacy setting, and a maximum ad content rating of G. Automatic coarse-location collection by the ad SDK is explicitly disabled. TEEN is a conservative default for the project's teen-oriented development context; the adult publisher must review the app's actual audience and applicable obligations before changing the age-treatment signal. UMP consent information is refreshed on every Android app launch, and any consent form required by Google may appear then. A privacy-options entry point is exposed when Google requires one. Actual banner requests remain restricted to the System & Privacy panel. This setting does not mean Google receives no device or ad-request data.

## Publisher account ownership

Google requires an AdMob publisher to be at least 18. A person under 18 must have a parent or legal guardian submit and own the publisher account using that adult's Google Account; payments are issued to the adult. Do not enter a false age or use someone else's identity without their supervision.

The adult publisher must register the app in their AdMob account and follow Google's app review and store-linking requirements before relying on live ads. Keep the project on test ads until the adult account owner has supplied the correct IDs and the app is eligible for live serving.

## Build settings

The Android build raises `minSdkVersion` to 24 and `compileSdkVersion` to 35 for GMA Next-Gen. The Capacitor 6 target SDK remains at its supported version until the Android project is upgraded to a newer Capacitor major version.

The GitHub Actions Android workflow reads these repository Actions variables (not secrets; AdMob IDs are public identifiers). Keep the build on Google's official test IDs until the adult publisher account owner has verified the app and live-ad eligibility:

- ADMOB_APP_ID: publisher's AdMob App ID, not an ad unit ID.
- ADMOB_BANNER_AD_UNIT_ID: the publisher's Android banner ad unit ID.
- ADMOB_TEST_MODE: true or false.

When the variables are absent, the build uses Google's official sample App ID and sample banner ID. This means test ads only. To switch to live ads, the adult publisher account owner must supply both valid IDs and explicitly set ADMOB_TEST_MODE=false. The configuration script rejects live mode if the sample IDs are still in use.

Never click your own ads, ask anyone to click them, or place ads next to controls in a way that could cause accidental taps.

## Validation

The GitHub Actions workflow runs the Node test suite, JavaScript syntax checks, security scan, and Android Gradle build. Runtime visibility and consent behavior still need to be checked on a physical Android device using a debug APK and Google's test ads.
