package lk.lankacare.medichannel.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import lk.lankacare.medichannel.crypto.HmacService;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.AuditAction;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.repository.UserRepository;
import lk.lankacare.medichannel.security.PasswordPolicy;
import lk.lankacare.medichannel.service.AuditService;

/**
 * Creates the first ADMIN from ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_NAME when no admin exists
 * yet. Runs in every environment, before the seeders. Bad or missing values are reported
 * without printing them, and start-up continues.
 */
@Component
@Order(0)
public class AdminBootstrapRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrapRunner.class);
    private static final String DEFAULT_NAME = "System Administrator";
    private static final int MAX_LENGTH = 120;

    private final UserRepository userRepository;
    private final HmacService hmacService;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final String email;
    private final String password;
    private final String name;

    public AdminBootstrapRunner(UserRepository userRepository, HmacService hmacService,
                                PasswordEncoder passwordEncoder, AuditService auditService,
                                @Value("${app.admin.email:}") String email,
                                @Value("${app.admin.password:}") String password,
                                @Value("${app.admin.name:}") String name) {
        this.userRepository = userRepository;
        this.hmacService = hmacService;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
        this.email = email;
        this.password = password;
        this.name = name;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (userRepository.existsByRole(Role.ADMIN)) {
            return;
        }
        String normalisedEmail = HmacService.normaliseEmail(email);
        if (normalisedEmail == null || normalisedEmail.isEmpty() || !normalisedEmail.contains("@")
                || normalisedEmail.length() > MAX_LENGTH) {
            log.warn("No admin account exists and ADMIN_EMAIL is missing or invalid; first admin not created");
            return;
        }
        if (!PasswordPolicy.isValid(password)) {
            log.warn("No admin account exists and ADMIN_PASSWORD does not meet the password rule; "
                    + "first admin not created");
            return;
        }
        String emailHash = hmacService.hash(normalisedEmail);
        if (userRepository.existsByEmailHash(emailHash)) {
            log.warn("ADMIN_EMAIL already belongs to a non-admin account; first admin not created");
            return;
        }

        String displayName = (name == null || name.isBlank()) ? DEFAULT_NAME : name.trim();
        if (displayName.length() > MAX_LENGTH) {
            displayName = displayName.substring(0, MAX_LENGTH);
        }
        User admin = userRepository.save(new User(normalisedEmail, emailHash, passwordEncoder.encode(password),
                Role.ADMIN, displayName));
        auditService.record(AuditAction.USER_CREATED, null, null, "USER", admin.getId(),
                "First admin created from environment settings");
        log.info("First admin account created (id={})", admin.getId());
    }
}
