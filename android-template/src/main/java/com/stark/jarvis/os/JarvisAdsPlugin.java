package com.stark.jarvis.os;

import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import androidx.coordinatorlayout.widget.CoordinatorLayout;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.ads.mobile.sdk.MobileAds;
import com.google.android.libraries.ads.mobile.sdk.banner.AdSize;
import com.google.android.libraries.ads.mobile.sdk.banner.AdView;
import com.google.android.libraries.ads.mobile.sdk.banner.BannerAd;
import com.google.android.libraries.ads.mobile.sdk.banner.BannerAdRequest;
import com.google.android.libraries.ads.mobile.sdk.common.AdLoadCallback;
import com.google.android.libraries.ads.mobile.sdk.common.AgeRestrictedTreatment;
import com.google.android.libraries.ads.mobile.sdk.common.LoadAdError;
import com.google.android.libraries.ads.mobile.sdk.common.RequestConfiguration;
import com.google.android.libraries.ads.mobile.sdk.initialization.InitializationConfig;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import java.util.concurrent.atomic.AtomicInteger;

@CapacitorPlugin(name = "JarvisAds")
public class JarvisAdsPlugin extends Plugin {
    private static final String TEST_BANNER_ID = "ca-app-pub-3940256099942544/9214589741";
    private static final Pattern BANNER_ID_PATTERN =
        Pattern.compile("^ca-app-pub-[0-9]{16}/[0-9]{10}$");

    private ConsentInformation consentInformation;
    private boolean consentReady = false;
    private boolean consentRequestInFlight = false;
    private boolean sdkInitialized = false;
    private boolean sdkInitializationInFlight = false;
    private final List<ConsentCallback> consentCallbacks = new ArrayList<>();

    private CoordinatorLayout rootLayout;
    private View webView;
    private AdView bannerView;
    private int bannerHeightPx;
    private int originalWebViewBottomMargin = Integer.MIN_VALUE;
    private PluginCall pendingBannerCall;
    private boolean bannerRequested = false;
    private String activeAdUnitId;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private Runnable bannerLoadTimeout;
    private final AtomicInteger placementGeneration = new AtomicInteger(0);

    private interface ConsentCallback {
        void onReady(boolean canRequestAds, boolean privacyOptionsRequired);
    }

    @PluginMethod
    public void prepareConsent(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            call.reject("The Android activity is not available.");
            return;
        }
        activity.runOnUiThread(() -> withConsent((canRequestAds, privacyOptionsRequired) -> {
            JSObject result = new JSObject();
            result.put("canRequestAds", canRequestAds);
            result.put("privacyOptionsRequired", privacyOptionsRequired);
            call.resolve(result);
        }));
    }

    @PluginMethod
    public void showBanner(PluginCall call) {
        String adUnitId = call.getString("adUnitId");
        boolean isTesting = call.getBoolean("isTesting", true);

        if (adUnitId == null || !BANNER_ID_PATTERN.matcher(adUnitId).matches()) {
            call.reject("A valid AdMob banner ad unit ID is required.");
            return;
        }
        if (isTesting && !TEST_BANNER_ID.equals(adUnitId)) {
            call.reject("Test mode only accepts Google's official Android test banner ID.");
            return;
        }
        if (!isTesting && TEST_BANNER_ID.equals(adUnitId)) {
            call.reject("A production build must use the publisher's own banner ad unit ID.");
            return;
        }

        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            call.reject("The Android activity is not available.");
            return;
        }

        final int requestGeneration = placementGeneration.incrementAndGet();
        activity.runOnUiThread(() -> withConsent((canRequestAds, privacyOptionsRequired) -> {
            if (requestGeneration != placementGeneration.get()) {
                JSObject result = new JSObject();
                result.put("shown", false);
                result.put("reason", "placement_closed");
                call.resolve(result);
                return;
            }
            if (!canRequestAds) {
                JSObject result = new JSObject();
                result.put("shown", false);
                result.put("reason", "consent_not_available");
                result.put("privacyOptionsRequired", privacyOptionsRequired);
                call.resolve(result);
                return;
            }

            if (pendingBannerCall != null && pendingBannerCall != call) {
                call.reject("An ad request is already in progress.");
                return;
            }
            pendingBannerCall = call;
            bannerRequested = true;
            activeAdUnitId = adUnitId;

            if (bannerView != null) {
                if (!reserveWebViewSpace()) {
                    rejectPendingBannerCall("The Android ad container is unavailable.");
                    return;
                }
                bannerView.setVisibility(View.VISIBLE);
                resolvePendingBannerCall();
                return;
            }

            initializeAdsAndLoad(adUnitId);
        }));
    }

    @PluginMethod
    public void hideBanner(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        activity.runOnUiThread(() -> {
            placementGeneration.incrementAndGet();
            bannerRequested = false;
            clearBannerLoadTimeout();
            removeBanner();
            if (pendingBannerCall != null) {
                JSObject result = new JSObject();
                result.put("shown", false);
                result.put("reason", "placement_closed");
                pendingBannerCall.resolve(result);
                pendingBannerCall = null;
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void showPrivacyOptions(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            call.reject("The Android activity is not available.");
            return;
        }
        activity.runOnUiThread(() -> withConsent((canRequestAds, required) -> {
            if (!required || consentInformation == null) {
                JSObject result = new JSObject();
                result.put("shown", false);
                result.put("required", false);
                call.resolve(result);
                return;
            }

            UserMessagingPlatform.showPrivacyOptionsForm(activity, formError -> {
                JSObject result = new JSObject();
                result.put("shown", formError == null);
                result.put("required", true);
                if (formError != null) result.put("errorCode", formError.getErrorCode());
                call.resolve(result);
            });
        }));
    }

    private void withConsent(ConsentCallback callback) {
        if (consentReady && consentInformation != null) {
            callback.onReady(
                consentInformation.canRequestAds(),
                isPrivacyOptionsRequired()
            );
            return;
        }

        consentCallbacks.add(callback);
        if (consentRequestInFlight) return;

        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            finishConsentRequest(false);
            return;
        }

        consentRequestInFlight = true;
        consentInformation = UserMessagingPlatform.getConsentInformation(getContext());
        ConsentRequestParameters parameters = new ConsentRequestParameters.Builder().build();

        consentInformation.requestConsentInfoUpdate(
            activity,
            parameters,
            () -> UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity, formError ->
                finishConsentRequest(consentInformation.canRequestAds())
            ),
            error -> finishConsentRequest(consentInformation.canRequestAds())
        );
    }

    private void finishConsentRequest(boolean canRequestAds) {
        consentReady = true;
        consentRequestInFlight = false;
        boolean privacyRequired = isPrivacyOptionsRequired();
        List<ConsentCallback> callbacks = new ArrayList<>(consentCallbacks);
        consentCallbacks.clear();
        for (ConsentCallback callback : callbacks) {
            callback.onReady(canRequestAds, privacyRequired);
        }
    }

    private boolean isPrivacyOptionsRequired() {
        return consentInformation != null
            && consentInformation.getPrivacyOptionsRequirementStatus()
                == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED;
    }

    private void initializeAdsAndLoad(String adUnitId) {
        if (sdkInitialized) {
            createAndLoadBanner(adUnitId);
            return;
        }
        if (sdkInitializationInFlight) return;

        sdkInitializationInFlight = true;
        String applicationId = getContext().getString(R.string.admob_app_id);
        RequestConfiguration requestConfiguration = new RequestConfiguration.Builder()
            .setAgeRestrictedTreatment(AgeRestrictedTreatment.TEEN)
            .setMaxAdContentRating(
                RequestConfiguration.MaxAdContentRating.MAX_AD_CONTENT_RATING_G
            )
            .setPublisherPrivacyPersonalizationState(
                RequestConfiguration.PublisherPrivacyPersonalizationState.DISABLED
            )
            .setCoarseLocationCollectionEnabled(false)
            .build();
        InitializationConfig initializationConfig = new InitializationConfig.Builder(applicationId)
            .setRequestConfiguration(requestConfiguration)
            .build();

        new Thread(() -> {
            try {
                MobileAds.initialize(getContext(), initializationConfig, initializationStatus -> {
                    Activity activity = getActivity();
                    if (activity == null || activity.isFinishing()) {
                        sdkInitializationInFlight = false;
                        rejectPendingBannerCall("The Android activity is no longer available.");
                        return;
                    }
                    activity.runOnUiThread(() -> {
                        sdkInitialized = true;
                        sdkInitializationInFlight = false;
                        if (bannerRequested && activeAdUnitId != null) createAndLoadBanner(activeAdUnitId);
                    });
                });
            } catch (RuntimeException error) {
                Activity activity = getActivity();
                if (activity != null) {
                    activity.runOnUiThread(() -> {
                        sdkInitializationInFlight = false;
                        rejectPendingBannerCall("Google Mobile Ads could not initialize.");
                    });
                } else {
                    sdkInitializationInFlight = false;
                    rejectPendingBannerCall("Google Mobile Ads could not initialize.");
                }
            }
        }, "jarvis-gma-init").start();
    }

    private void createAndLoadBanner(String adUnitId) {
        if (!bannerRequested) return;
        Activity activity = getActivity();
        View currentWebView = getBridge() == null ? null : getBridge().getWebView();
        if (activity == null || currentWebView == null
            || !(currentWebView.getParent() instanceof CoordinatorLayout)) {
            rejectPendingBannerCall("The Android ad container is unavailable.");
            return;
        }

        webView = currentWebView;
        rootLayout = (CoordinatorLayout) currentWebView.getParent();

        float density = getContext().getResources().getDisplayMetrics().density;
        int availableWidthPx = rootLayout.getWidth();
        if (availableWidthPx <= 0) {
            availableWidthPx = getContext().getResources().getDisplayMetrics().widthPixels;
        }
        int availableWidthDp = Math.max(1, Math.round(availableWidthPx / density));
        AdSize adSize = AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(
            getContext(), availableWidthDp
        );
        bannerHeightPx = adSize.getHeightInPixels(getContext());
        if (bannerHeightPx <= 0) {
            rejectPendingBannerCall("Google returned an invalid banner size.");
            return;
        }

        AdView adView = new AdView(activity);
        adView.setVisibility(View.GONE);

        CoordinatorLayout.LayoutParams adParams = new CoordinatorLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            bannerHeightPx
        );
        adParams.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;

        try {
            rootLayout.addView(adView, adParams);
            bannerView = adView;

            // Do not shrink the WebView until an actual ad has loaded. This prevents
            // an empty reserved strip when inventory is unavailable or the request stalls.
            BannerAdRequest adRequest = new BannerAdRequest.Builder(adUnitId, adSize).build();
            startBannerLoadTimeout(adView, 15000);
            adView.loadAd(adRequest, new AdLoadCallback<BannerAd>() {
                @Override
                public void onAdLoaded(BannerAd bannerAd) {
                    // GMA Next-Gen callbacks run on a background thread. All Android
                    // view/layout operations must be posted back to the UI thread.
                    activity.runOnUiThread(() -> {
                        if (bannerView != adView) return;
                        clearBannerLoadTimeout();
                        if (!bannerRequested) {
                            removeBanner();
                            return;
                        }
                        if (!reserveWebViewSpace()) {
                            removeBanner();
                            rejectPendingBannerCall("The Android layout could not reserve space for the loaded ad.");
                            return;
                        }
                        adView.setVisibility(View.VISIBLE);
                        resolvePendingBannerCall();
                    });
                }

                @Override
                public void onAdFailedToLoad(LoadAdError error) {
                    activity.runOnUiThread(() -> {
                        if (bannerView != adView) return;
                        clearBannerLoadTimeout();
                        removeBanner();
                        resolvePendingBannerCall(false, "ad_load_failed", String.valueOf(error.getCode()));
                    });
                }
            });
        } catch (RuntimeException error) {
            removeBanner();
            rejectPendingBannerCall("Google Mobile Ads could not create the banner view.");
        }
    }

    private boolean reserveWebViewSpace() {
        if (webView == null || rootLayout == null || bannerView == null || bannerHeightPx <= 0) {
            return false;
        }
        ViewGroup.LayoutParams rawParams = webView.getLayoutParams();
        if (!(rawParams instanceof CoordinatorLayout.LayoutParams)) return false;

        CoordinatorLayout.LayoutParams params = (CoordinatorLayout.LayoutParams) rawParams;
        if (originalWebViewBottomMargin == Integer.MIN_VALUE) {
            originalWebViewBottomMargin = params.bottomMargin;
        }
        params.bottomMargin = originalWebViewBottomMargin + bannerHeightPx;
        webView.setLayoutParams(params);
        return true;
    }

    private void restoreWebViewSpace() {
        if (webView == null || originalWebViewBottomMargin == Integer.MIN_VALUE) return;
        ViewGroup.LayoutParams rawParams = webView.getLayoutParams();
        if (rawParams instanceof CoordinatorLayout.LayoutParams) {
            CoordinatorLayout.LayoutParams params = (CoordinatorLayout.LayoutParams) rawParams;
            params.bottomMargin = originalWebViewBottomMargin;
            webView.setLayoutParams(params);
        }
    }

    private void startBannerLoadTimeout(AdView expectedView, long timeoutMs) {
        clearBannerLoadTimeout();
        bannerLoadTimeout = () -> {
            if (bannerView != expectedView || pendingBannerCall == null) return;
            bannerRequested = false;
            removeBanner();
            resolvePendingBannerCall(false, "ad_load_timeout", null);
        };
        mainHandler.postDelayed(bannerLoadTimeout, timeoutMs);
    }

    private void clearBannerLoadTimeout() {
        if (bannerLoadTimeout != null) {
            mainHandler.removeCallbacks(bannerLoadTimeout);
            bannerLoadTimeout = null;
        }
    }

    private void resolvePendingBannerCall() {
        resolvePendingBannerCall(true, null, null);
    }

    private void resolvePendingBannerCall(boolean shown, String reason, String errorCode) {
        clearBannerLoadTimeout();
        if (pendingBannerCall == null) return;
        JSObject result = new JSObject();
        result.put("shown", shown);
        if (reason != null) result.put("reason", reason);
        if (errorCode != null) result.put("errorCode", errorCode);
        pendingBannerCall.resolve(result);
        pendingBannerCall = null;
    }

    private void rejectPendingBannerCall(String message) {
        clearBannerLoadTimeout();
        if (pendingBannerCall == null) return;
        pendingBannerCall.reject(message);
        pendingBannerCall = null;
    }

    private void removeBanner() {
        clearBannerLoadTimeout();
        if (bannerView != null) {
            if (rootLayout != null) rootLayout.removeView(bannerView);
            bannerView.destroy();
            bannerView = null;
        }
        restoreWebViewSpace();
        bannerHeightPx = 0;
    }

    @Override
    protected void handleOnDestroy() {
        clearBannerLoadTimeout();
        removeBanner();
        super.handleOnDestroy();
    }
}
