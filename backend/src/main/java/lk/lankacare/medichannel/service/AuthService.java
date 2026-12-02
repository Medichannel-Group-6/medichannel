package lk.lankacare.medichannel.service;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.lankacare.medichannel.common.exception.ApiException;
import lk.lankacare.medichannel.common.exception.BadRequestException;
import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.crypto.HmacService;
import lk.lankacare.medichannel.dto.auth.AuthUserDto;
import lk.lankacare.medichannel.dto.auth.ChangePasswordRequest;
import lk.lankacare.medichannel.dto.auth.LoginRequest;
import lk.lankacare.medichannel.dto.auth.LoginResponse;
import lk.lankacare.medichannel.dto.auth.RegisterRequest;
import lk.lankacare.medichannel.dto.auth.WsTicketResponse;
import lk.lankacare.medichannel.entity.Patient;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.repository.PatientRepository;
import lk.lankacare.medichannel.repository.UserRepository;
import lk.lankacare.medichannel.security.AuthUser;
import lk.lankacare.medichannel.security.CurrentUser;
import lk.lankacare.medichannel.security.JwtService;
import lk.lankacare.medichannel.security.PasswordPolicy;

@Service
public class AuthService {

    /** Section 12 lockout: 5 wrong passwords lock the account for 15 minutes. */
    public static final int MAX_FAILED_LOGINS = 5;
    public static final Duration LOCK_DURATION = Duration.ofMinutes(15);

    private final UserRepository userRepository;
    private final PatientRepository patientRepository;
    private final HmacService hmacService;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final Clock clock;

    /** Checked when the email is unknown, so that case takes as long as a wrong password. */
    private final String dummyHash;

    public AuthService(UserRepository userRepository, PatientRepository patientRepository,
                       HmacService hmacService, PasswordEncoder passwordEncoder, JwtService jwtService,
                       Clock clock) {
        this.userRepository = userRepository;
        this.patientRepository = patientRepository;
        this.hmacService = hmacService;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.clock = clock;
        this.dummyHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    @Transactional
    public AuthUserDto register(RegisterRequest request) {
        String email = HmacService.normaliseEmail(request.email());
        String nic = HmacService.normaliseNic(request.nic());
        String emailHash = hmacService.hash(email);
        String nicHash = hmacService.hash(nic);

        if (userRepository.existsByEmailHash(emailHash)) {
            throw new ConflictException(ErrorCode.EMAIL_TAKEN);
        }
        if (patientRepository.existsByNicHash(nicHash)) {
            throw new ConflictException(ErrorCode.NIC_TAKEN);
        }

        // Two requests can pass the checks above at the same moment; the unique hash columns
        // stop the second one and GlobalExceptionHandler maps it to the same 409 code.
        User user = userRepository.saveAndFlush(new User(email, emailHash,
                passwordEncoder.encode(request.password()), Role.CUSTOMER, null));
        Patient patient = patientRepository.saveAndFlush(new Patient(user, request.fullName().trim(), nic,
                nicHash, request.dateOfBirth(), request.gender(), request.phone().trim(),
                request.address().trim(), false));
        return toDto(user, patient.getFullName());
    }

    /**
     * Every failure gives the same 401 INVALID_CREDENTIALS, so the response never tells whether
     * the email exists, the password was wrong, or the account is locked or inactive.
     * noRollbackFor keeps the failed-attempt counter even though the method throws.
     */
    @Transactional(noRollbackFor = ApiException.class)
    public LoginResponse login(LoginRequest request) {
        OffsetDateTime now = OffsetDateTime.now(clock);
        Optional<User> found = userRepository.findByEmailHash(hmacService.hashEmail(request.email()));
        if (found.isEmpty()) {
            passwordMatches(request.password(), dummyHash);
            throw invalidCredentials();
        }

        User user = found.get();
        boolean passwordOk = passwordMatches(request.password(), user.getPasswordHash());
        if (user.isLockedAt(now) || !user.isActive()) {
            throw invalidCredentials();
        }
        if (!passwordOk) {
            recordFailedLogin(user, now);
            throw invalidCredentials();
        }

        user.setFailedLoginCount(0);
        user.setLockedUntil(null);
        user.setLastLoginAt(now);
        JwtService.IssuedToken issued = jwtService.createAccessToken(user);
        return new LoginResponse(issued.token(), issued.expiresAt(), toDto(user));
    }

    @Transactional(readOnly = true)
    public AuthUserDto me() {
        return toDto(loadCurrentUser());
    }

    @Transactional
    public void changePassword(ChangePasswordRequest request) {
        User user = loadCurrentUser();
        if (!passwordMatches(request.currentPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Your current password is not correct.");
        }
        if (request.currentPassword().equals(request.newPassword())) {
            throw new BadRequestException("Choose a new password that is different from the current one.");
        }
        PasswordPolicy.validate(request.newPassword());
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.setMustChangePassword(false);
    }

    public WsTicketResponse wsTicket() {
        AuthUser current = CurrentUser.get();
        return new WsTicketResponse(jwtService.createWsTicket(current), JwtService.WS_TICKET_TTL.toSeconds());
    }

    private void recordFailedLogin(User user, OffsetDateTime now) {
        int failures = user.getFailedLoginCount() + 1;
        if (failures >= MAX_FAILED_LOGINS) {
            user.setLockedUntil(now.plus(LOCK_DURATION));
            failures = 0;
        }
        user.setFailedLoginCount(failures);
    }

    /** bcrypt only reads 72 bytes; longer input is treated as a wrong password, not an error. */
    private boolean passwordMatches(String raw, String hash) {
        if (raw == null || raw.getBytes(StandardCharsets.UTF_8).length > PasswordPolicy.MAX_BYTES) {
            passwordEncoder.matches("x", dummyHash);
            return false;
        }
        return passwordEncoder.matches(raw, hash);
    }

    private User loadCurrentUser() {
        return userRepository.findById(CurrentUser.get().id()).orElseThrow(NotFoundException::new);
    }

    private AuthUserDto toDto(User user) {
        String name = user.getRole() == Role.CUSTOMER
                ? patientRepository.findByUserId(user.getId()).map(Patient::getFullName).orElse(null)
                : user.getDisplayName();
        return toDto(user, name);
    }

    private static AuthUserDto toDto(User user, String displayName) {
        return new AuthUserDto(user.getId(), user.getRole(), displayName, user.isMustChangePassword());
    }

    private static ApiException invalidCredentials() {
        return new ApiException(ErrorCode.INVALID_CREDENTIALS);
    }
}
