package com.stark.jarvis.os;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** AES-GCM encrypted app-private storage backed by a non-exportable Android Keystore key. */
@CapacitorPlugin(name = "SecureStorage")
public class SecureStoragePlugin extends Plugin {
    private static final String PREFS = "jarvis_secure_storage_v1";
    private static final String KEY_ALIAS = "com.stark.jarvis.os.secure_storage_v1";
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int IV_LENGTH = 12;
    private static final int TAG_LENGTH_BITS = 128;

    @PluginMethod
    public void set(PluginCall call) {
        String key = call.getString("key");
        String value = call.getString("value");
        if (!validKey(key) || value == null) { call.reject("A valid storage key and value are required."); return; }
        try {
            byte[] packed = encryptPayload(key, value);
            boolean saved = getContext().getSharedPreferences(PREFS, 0).edit()
                .putString(key, Base64.encodeToString(packed, Base64.NO_WRAP)).commit();
            if (!saved) { call.reject("Secure storage could not commit the encrypted value."); return; }
            JSObject result = new JSObject(); result.put("stored", true); call.resolve(result);
        } catch (Exception error) { call.reject("Secure storage encryption failed.", error); }
    }

    @PluginMethod
    public void get(PluginCall call) {
        String key = call.getString("key");
        if (!validKey(key)) { call.reject("A valid storage key is required."); return; }
        String encoded = getContext().getSharedPreferences(PREFS, 0).getString(key, null);
        JSObject result = new JSObject();
        if (encoded == null) { result.put("value", (String) null); call.resolve(result); return; }
        try {
            byte[] packed = Base64.decode(encoded, Base64.NO_WRAP);
            String value;
            try {
                value = decryptPayload(key, packed, true);
            } catch (Exception currentFormatError) {
                // One-time migration for values encrypted before key-bound AAD was introduced.
                value = decryptPayload(key, packed, false);
                byte[] migrated = encryptPayload(key, value);
                boolean saved = getContext().getSharedPreferences(PREFS, 0).edit()
                    .putString(key, Base64.encodeToString(migrated, Base64.NO_WRAP)).commit();
                if (!saved) { call.reject("Secure storage could not migrate the encrypted value."); return; }
            }
            result.put("value", value);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Secure storage could not decrypt this value. Sign in again if device security state changed.", error);
        }
    }

    private byte[] encryptPayload(String key, String value) throws Exception {
        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey());
        cipher.updateAAD(key.getBytes(StandardCharsets.UTF_8));
        byte[] iv = cipher.getIV();
        byte[] encrypted = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
        ByteBuffer packed = ByteBuffer.allocate(iv.length + encrypted.length);
        packed.put(iv);
        packed.put(encrypted);
        return packed.array();
    }

    private String decryptPayload(String key, byte[] packed, boolean bindKeyAsAad) throws Exception {
        if (packed.length <= IV_LENGTH) throw new IllegalArgumentException("Invalid encrypted payload.");
        ByteBuffer buffer = ByteBuffer.wrap(packed);
        byte[] iv = new byte[IV_LENGTH];
        buffer.get(iv);
        byte[] encrypted = new byte[buffer.remaining()];
        buffer.get(encrypted);
        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), new GCMParameterSpec(TAG_LENGTH_BITS, iv));
        if (bindKeyAsAad) cipher.updateAAD(key.getBytes(StandardCharsets.UTF_8));
        return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
    }

    @PluginMethod
    public void remove(PluginCall call) {
        String key = call.getString("key");
        if (!validKey(key)) { call.reject("A valid storage key is required."); return; }
        boolean removed = getContext().getSharedPreferences(PREFS, 0).edit().remove(key).commit();
        if (!removed) { call.reject("Secure storage could not remove the value."); return; }
        call.resolve();
    }

    private boolean validKey(String key) { return key != null && key.matches("[A-Za-z0-9._-]{1,128}"); }

    private SecretKey getOrCreateKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        keyStore.load(null);
        java.security.Key existing = keyStore.getKey(KEY_ALIAS, null);
        if (existing instanceof SecretKey) return (SecretKey) existing;
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setRandomizedEncryptionRequired(true)
            .build());
        return generator.generateKey();
    }
}
