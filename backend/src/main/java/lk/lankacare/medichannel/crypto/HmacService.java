package lk.lankacare.medichannel.crypto;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.HexFormat;
import java.util.Locale;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.stereotype.Component;

/**
 * Keyed HMAC-SHA256 for the *_hash columns. Encrypted values are random, so these hashes are
 * what make email and NIC searchable and unique without storing them in plain text.
 */
@Component
public class HmacService {

    private static final String ALGORITHM = "HmacSHA256";

    private final SecretKeySpec key;

    public HmacService(CryptoKeys keys) {
        this.key = new SecretKeySpec(keys.hmacKey(), ALGORITHM);
    }

    /** Lower-case hex HMAC of the value as given. Callers normalise first. */
    public String hash(String value) {
        if (value == null) {
            return null;
        }
        try {
            Mac mac = Mac.getInstance(ALGORITHM);
            mac.init(key);
            return HexFormat.of().formatHex(mac.doFinal(value.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Hashing failed", ex);
        }
    }

    public String hashEmail(String email) {
        return hash(normaliseEmail(email));
    }

    public String hashNic(String nic) {
        return hash(normaliseNic(nic));
    }

    public static String normaliseEmail(String email) {
        return email == null ? null : email.trim().toLowerCase(Locale.ROOT);
    }

    public static String normaliseNic(String nic) {
        return nic == null ? null : nic.trim().toUpperCase(Locale.ROOT);
    }
}
