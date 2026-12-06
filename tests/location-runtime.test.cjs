'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { getCurrentPosition } = require('../www/location-runtime.js');

const OPTIONS = {
  enableHighAccuracy: true,
  timeout: 20000,
  maximumAge: 60000
};

test('browser GPS uses navigator.geolocation and never calls Capacitor permission methods', async () => {
  let receivedOptions = null;
  let nativeCalls = 0;
  const expectedPosition = { coords: { latitude: 21.17, longitude: 72.83 } };
  const capacitor = {
    isNativePlatform: () => false,
    Plugins: {
      Geolocation: {
        checkPermissions() { nativeCalls += 1; throw new Error('must not be called'); },
        requestPermissions() { nativeCalls += 1; throw new Error('must not be called'); }
      }
    }
  };
  const navigatorLike = {
    geolocation: {
      getCurrentPosition(resolve, reject, options) {
        receivedOptions = options;
        resolve(expectedPosition);
      }
    }
  };

  const position = await getCurrentPosition({ capacitor, navigatorLike, requestPermission: true });
  assert.equal(position, expectedPosition);
  assert.deepEqual(receivedOptions, OPTIONS);
  assert.equal(nativeCalls, 0);
});

test('Android GPS checks the native permission and requests it only when requested', async () => {
  const calls = [];
  const expectedPosition = { coords: { latitude: 21.17, longitude: 72.83 } };
  const nativeGeolocation = {
    async checkPermissions() {
      calls.push('check');
      return { location: 'denied', coarseLocation: 'denied' };
    },
    async requestPermissions() {
      calls.push('request');
      return { location: 'granted', coarseLocation: 'granted' };
    },
    async getCurrentPosition(options) {
      calls.push({ get: options });
      return expectedPosition;
    }
  };
  const capacitor = {
    isNativePlatform: () => true,
    Plugins: { Geolocation: nativeGeolocation }
  };
  const navigatorLike = {
    geolocation: {
      getCurrentPosition() { throw new Error('Browser GPS must not be called in a native Android runtime.'); }
    }
  };

  const position = await getCurrentPosition({ capacitor, navigatorLike, requestPermission: true });
  assert.equal(position, expectedPosition);
  assert.deepEqual(calls, ['check', 'request', { get: OPTIONS }]);
});

test('Android GPS does not request permission or obtain a fix when access is denied', async () => {
  let requestCount = 0;
  let positionCount = 0;
  const nativeGeolocation = {
    async checkPermissions() {
      return { location: 'denied', coarseLocation: 'denied' };
    },
    async requestPermissions() {
      requestCount += 1;
      return { location: 'granted' };
    },
    async getCurrentPosition() {
      positionCount += 1;
      return {};
    }
  };
  const capacitor = { isNativePlatform: () => true, Plugins: { Geolocation: nativeGeolocation } };

  await assert.rejects(
    getCurrentPosition({ capacitor, navigatorLike: {}, requestPermission: false }),
    /Location permission is not granted/
  );
  assert.equal(requestCount, 0);
  assert.equal(positionCount, 0);
});

test('native Android runtime reports a missing Geolocation plugin instead of silently switching APIs', async () => {
  const capacitor = { isNativePlatform: () => true, Plugins: {} };
  await assert.rejects(
    getCurrentPosition({
      capacitor,
      navigatorLike: { geolocation: { getCurrentPosition() { throw new Error('must not be used'); } } }
    }),
    /Android location plugin is not registered/
  );
});

test('browser runtime reports missing location services clearly', async () => {
  await assert.rejects(
    getCurrentPosition({ capacitor: { isNativePlatform: () => false }, navigatorLike: {} }),
    /Location services are unavailable in this browser/
  );
});
