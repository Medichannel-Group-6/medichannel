package lk.lankacare.medichannel.support;

import java.security.SecureRandom;
import java.util.Base64;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * Base class for integration tests. Uses the "test" profile (local medichannel_test database)
 * and generates random crypto keys and a random JWT secret at runtime, so no key is ever
 * written to a file.
 */
@SpringBootTest
@ActiveProfiles("test")
public abstract class IntegrationTestBase {

    private static final SecureRandom RANDOM = new SecureRandom();

    private static final String ENC_KEY = randomBase64(32);
    private static final String HMAC_KEY = randomBase64(32);
    private static final String JWT_SECRET = randomBase64(48);

    @DynamicPropertySource
    static void randomSecrets(DynamicPropertyRegistry registry) {
        registry.add("app.crypto.enc-key", () -> ENC_KEY);
        registry.add("app.crypto.hmac-key", () -> HMAC_KEY);
        registry.add("app.jwt.secret", () -> JWT_SECRET);
    }

    private static String randomBase64(int bytes) {
        byte[] buffer = new byte[bytes];
        RANDOM.nextBytes(buffer);
        return Base64.getEncoder().encodeToString(buffer);
    }
}
