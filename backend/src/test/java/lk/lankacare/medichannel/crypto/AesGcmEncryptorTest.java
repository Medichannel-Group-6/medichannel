package lk.lankacare.medichannel.crypto;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.util.Base64;

import org.junit.jupiter.api.Test;

class AesGcmEncryptorTest {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final AesGcmEncryptor encryptor = new AesGcmEncryptor(new CryptoKeys(randomKey(), randomKey()));

    @Test
    void roundTripReturnsOriginalText() {
        String plain = "Nimal Perera, 45/2 Galle Road, Colombo 03";
        String stored = encryptor.encrypt(plain);

        assertThat(stored).doesNotContain("Nimal");
        assertThat(encryptor.decrypt(stored)).isEqualTo(plain);
    }

    @Test
    void samePlaintextGivesDifferentCiphertext() {
        assertThat(encryptor.encrypt("199012345678")).isNotEqualTo(encryptor.encrypt("199012345678"));
    }

    @Test
    void tamperedCiphertextIsRejected() {
        byte[] data = Base64.getDecoder().decode(encryptor.encrypt("diagnosis"));
        data[data.length - 1] ^= 0x01;
        String tampered = Base64.getEncoder().encodeToString(data);

        assertThatThrownBy(() -> encryptor.decrypt(tampered))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Decryption failed");
    }

    @Test
    void wrongKeyIsRejected() {
        AesGcmEncryptor other = new AesGcmEncryptor(new CryptoKeys(randomKey(), randomKey()));
        String stored = encryptor.encrypt("advice");

        assertThatThrownBy(() -> other.decrypt(stored)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void nullStaysNull() {
        assertThat(encryptor.encrypt(null)).isNull();
        assertThat(encryptor.decrypt(null)).isNull();
    }

    @Test
    void localDateConverterRoundTrip() {
        EncryptedLocalDateConverter converter = new EncryptedLocalDateConverter(encryptor);
        LocalDate dob = LocalDate.of(1990, 4, 21);

        assertThat(converter.convertToEntityAttribute(converter.convertToDatabaseColumn(dob))).isEqualTo(dob);
    }

    @Test
    void keysMustBe32BytesAndDifferent() {
        String key = randomKey();
        String shortKey = Base64.getEncoder().encodeToString(new byte[16]);

        assertThatThrownBy(() -> new CryptoKeys(shortKey, key))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageNotContaining(shortKey);
        assertThatThrownBy(() -> new CryptoKeys(key, key)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new CryptoKeys("", key)).isInstanceOf(IllegalStateException.class);
    }

    private static String randomKey() {
        byte[] key = new byte[32];
        RANDOM.nextBytes(key);
        return Base64.getEncoder().encodeToString(key);
    }
}
