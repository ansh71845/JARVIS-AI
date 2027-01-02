'use strict';

(function exposeLocationRuntime(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JarvisLocationRuntime = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createLocationRuntime() {
  const POSITION_OPTIONS = Object.freeze({
    enableHighAccuracy: true,
    timeout: 20000,
    maximumAge: 60000
  });

  function hasGrantedLocationPermission(permission) {
    return permission?.location === 'granted' || permission?.coarseLocation === 'granted';
  }

  function getBrowserPosition(geolocation) {
    if (!geolocation || typeof geolocation.getCurrentPosition !== 'function') {
      return Promise.reject(new Error('Location services are unavailable in this browser. Search for a city instead.'));
    }
    return new Promise((resolve, reject) => {
      geolocation.getCurrentPosition(resolve, reject, { ...POSITION_OPTIONS });
    });
  }

  async function getCurrentPosition({
    capacitor = typeof window !== 'undefined' ? window.Capacitor : null,
    navigatorLike = typeof navigator !== 'undefined' ? navigator : null,
    requestPermission = false
  } = {}) {
    const isNative = Boolean(
      capacitor &&
      typeof capacitor.isNativePlatform === 'function' &&
      capacitor.isNativePlatform()
    );
    const nativeGeolocation = isNative ? capacitor?.Plugins?.Geolocation : null;

    if (!isNative) {
      return getBrowserPosition(navigatorLike?.geolocation);
    }
    if (!nativeGeolocation) {
      throw new Error('The Android location plugin is not registered. Rebuild JARVIS with the current Capacitor location plugin.');
    }

    if (typeof nativeGeolocation.checkPermissions !== 'function' ||
        typeof nativeGeolocation.getCurrentPosition !== 'function') {
      throw new Error('The Android location plugin is incomplete. Rebuild JARVIS with the current Capacitor location plugin.');
    }

    let permission = await nativeGeolocation.checkPermissions();
    if (!hasGrantedLocationPermission(permission) && requestPermission) {
      if (typeof nativeGeolocation.requestPermissions !== 'function') {
        throw new Error('Android location permission cannot be requested by this build.');
      }
      permission = await nativeGeolocation.requestPermissions();
    }

    if (!hasGrantedLocationPermission(permission)) {
      throw new Error('Location permission is not granted. Enable Location access for JARVIS in Android Settings.');
    }

    return nativeGeolocation.getCurrentPosition({ ...POSITION_OPTIONS });
  }

  return { getCurrentPosition, hasGrantedLocationPermission };
});
