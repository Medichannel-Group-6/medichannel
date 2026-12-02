package lk.lankacare.medichannel.seed;

import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import lk.lankacare.medichannel.crypto.HmacService;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.repository.UserRepository;
import lk.lankacare.medichannel.security.PasswordPolicy;

/**
 * Shared by the seeders. Every seeded account gets SEED_DEFAULT_PASSWORD and is saved through
 * JPA, so the email is encrypted like any other account.
 */
@Component
public class SeedSupport {

    private final UserRepository userRepository;
    private final HmacService hmacService;
    private final PasswordEncoder passwordEncoder;
    private final String defaultPassword;

    public SeedSupport(UserRepository userRepository, HmacService hmacService, PasswordEncoder passwordEncoder,
                       @Value("${app.seed.default-password:}") String defaultPassword) {
        this.userRepository = userRepository;
        this.hmacService = hmacService;
        this.passwordEncoder = passwordEncoder;
        this.defaultPassword = defaultPassword;
    }

    /** False when SEED_DEFAULT_PASSWORD is missing or fails BR-10; seeders then skip. */
    public boolean defaultPasswordUsable() {
        return PasswordPolicy.isValid(defaultPassword);
    }

    public Optional<User> findUser(String email) {
        return userRepository.findByEmailHash(hmacService.hashEmail(email));
    }

    /** Creates the account, or returns empty when an account with this email already exists. */
    public Optional<User> createUser(String email, Role role, String displayName) {
        String normalised = HmacService.normaliseEmail(email);
        String emailHash = hmacService.hash(normalised);
        if (userRepository.existsByEmailHash(emailHash)) {
            return Optional.empty();
        }
        User user = new User(normalised, emailHash, passwordEncoder.encode(defaultPassword), role, displayName);
        return Optional.of(userRepository.save(user));
    }
}
