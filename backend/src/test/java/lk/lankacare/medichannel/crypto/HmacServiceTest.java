package lk.lankacare.medichannel.crypto;

import static org.assertj.core.api.Assertions.assertThat;

import java.security.SecureRandom;
import java.util.Base64;

import org.junit.jupiter.api.Test;

class HmacServiceTest {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final HmacService hmac = new HmacService(new CryptoKeys(randomKey(), randomKey()));

    @Test
    void sameInputGivesSameHash() {
        assertThat(hmac.hash("value")).isEqualTo(hmac.hash("value"));
        assertThat(hmac.hash("value")).hasSize(64).matches("[0-9a-f]{64}");
    }

    @Test
    void emailIsTrimmedAndCaseInsensitive() {
        assertThat(hmac.hashEmail("  Patient1@Example.TEST ")).isEqualTo(hmac.hashEmail("patient1@example.test"));
    }

    @Test
    void nicIsTrimmedAndUpperCased() {
        assertThat(hmac.hashNic(" 901234567v")).isEqualTo(hmac.hashNic("901234567V"));
    }

    @Test
    void differentKeysGiveDifferentHashes() {
        HmacService other = new HmacService(new CryptoKeys(randomKey(), randomKey()));

        assertThat(other.hash("value")).isNotEqualTo(hmac.hash("value"));
    }

    @Test
    void nullStaysNull() {
        assertThat(hmac.hash(null)).isNull();
    }

    private static String randomKey() {
        byte[] key = new byte[32];
        RANDOM.nextBytes(key);
        return Base64.getEncoder().encodeToString(key);
    }
}
