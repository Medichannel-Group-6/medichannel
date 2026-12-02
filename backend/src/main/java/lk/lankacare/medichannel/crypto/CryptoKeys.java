package lk.lankacare.medichannel.crypto;

import java.util.Arrays;
import java.util.Base64;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * The two 256-bit keys from APP_ENC_KEY and APP_HMAC_KEY. Checked once at start-up so a bad
 * configuration fails fast. Error messages never include key material.
 */
@ConfigurationProperties("app.crypto")
public class CryptoKeys {

    private static final int KEY_BYTES = 32;

    private final byte[] encKey;
    private final byte[] hmacKey;

    public CryptoKeys(String encKey, String hmacKey) {
        this.encKey = decode(encKey, "app.crypto.enc-key (APP_ENC_KEY)");
        this.hmacKey = decode(hmacKey, "app.crypto.hmac-key (APP_HMAC_KEY)");
        if (Arrays.equals(this.encKey, this.hmacKey)) {
            throw new IllegalStateException("APP_ENC_KEY and APP_HMAC_KEY must be different keys");
        }
    }

    public byte[] encKey() {
        return encKey.clone();
    }

    public byte[] hmacKey() {
        return hmacKey.clone();
    }

    private static byte[] decode(String base64, String name) {
        if (base64 == null || base64.isBlank()) {
            throw new IllegalStateException(name + " is not set");
        }
        byte[] key;
        try {
            key = Base64.getDecoder().decode(base64.trim());
        } catch (IllegalArgumentException ex) {
            // The decoder's own message can quote a key character, so it is not chained.
            throw new IllegalStateException(name + " is not valid base64");
        }
        if (key.length != KEY_BYTES) {
            throw new IllegalStateException(name + " must decode to exactly " + KEY_BYTES + " bytes");
        }
        return key;
    }
}
