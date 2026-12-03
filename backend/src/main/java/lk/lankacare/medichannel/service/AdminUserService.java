package lk.lankacare.medichannel.service;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.crypto.HmacService;
import lk.lankacare.medichannel.dto.admin.AdminDashboardDto;
import lk.lankacare.medichannel.dto.admin.AdminUserDto;
import lk.lankacare.medichannel.dto.admin.CreateStaffRequest;
import lk.lankacare.medichannel.dto.admin.CreateStaffResponse;
import lk.lankacare.medichannel.dto.admin.TemporaryPasswordResponse;
import lk.lankacare.medichannel.entity.Patient;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.AuditAction;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.repository.AuditLogRepository;
import lk.lankacare.medichannel.repository.PatientRepository;
import lk.lankacare.medichannel.repository.UserRepository;
import lk.lankacare.medichannel.security.AuthUser;
import lk.lankacare.medichannel.security.CurrentUser;
import lk.lankacare.medichannel.security.PasswordPolicy;

/** Staff account management for ADMIN. Temporary passwords are returned once and never logged. */
@Service
public class AdminUserService {

    private static final int MAX_PAGE_SIZE = 100;
    private static final int TEMP_PASSWORD_LENGTH = 12;
    private static final String TARGET_USER = "USER";

    // No look-alike characters (0/O, 1/l/I), so a password read off the screen is typed correctly.
    private static final String LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
    private static final String DIGITS = "23456789";
    private static final String SYMBOLS = "!@#$%*?";

    private final UserRepository userRepository;
    private final PatientRepository patientRepository;
    private final AuditLogRepository auditLogRepository;
    private final HmacService hmacService;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    public AdminUserService(UserRepository userRepository, PatientRepository patientRepository,
                            AuditLogRepository auditLogRepository, HmacService hmacService,
                            PasswordEncoder passwordEncoder, AuditService auditService, Clock clock) {
        this.userRepository = userRepository;
        this.patientRepository = patientRepository;
        this.auditLogRepository = auditLogRepository;
        this.hmacService = hmacService;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminUserDto> search(Role role, String q, int page, int size) {
        String query = (q == null || q.isBlank()) ? null : q.trim();
        String emailHash = query == null ? null : hmacService.hashEmail(query);
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE));
        Page<User> users = userRepository.searchByNameOrEmail(role, query, emailHash, pageable);

        // Customers have no display name; their name lives encrypted on the patient record.
        List<Long> customerIds = users.getContent().stream()
                .filter(user -> user.getRole() == Role.CUSTOMER)
                .map(User::getId)
                .toList();
        Map<Long, String> patientNames = customerIds.isEmpty() ? Map.of()
                : patientRepository.findByUserIdIn(customerIds).stream()
                        .collect(Collectors.toMap(patient -> patient.getUser().getId(), Patient::getFullName));

        OffsetDateTime now = OffsetDateTime.now(clock);
        return PageResponse.of(users, user -> toDto(user, patientNames.get(user.getId()), now));
    }

    @Transactional
    public CreateStaffResponse createStaff(CreateStaffRequest request) {
        AuthUser admin = CurrentUser.get();
        String email = HmacService.normaliseEmail(request.email());
        String emailHash = hmacService.hash(email);
        if (userRepository.existsByEmailHash(emailHash)) {
            throw new ConflictException(ErrorCode.EMAIL_TAKEN);
        }

        String temporaryPassword = generateTemporaryPassword();
        User user = new User(email, emailHash, passwordEncoder.encode(temporaryPassword),
                request.role().toRole(), request.displayName().trim());
        user.setMustChangePassword(true);
        user = userRepository.saveAndFlush(user);

        auditService.record(AuditAction.USER_CREATED, admin.id(), admin.role(), TARGET_USER, user.getId(),
                "Role " + user.getRole().name());
        return new CreateStaffResponse(toDto(user, null, OffsetDateTime.now(clock)), temporaryPassword);
    }

    @Transactional
    public AdminUserDto setActive(Long userId, boolean active) {
        AuthUser admin = CurrentUser.get();
        if (admin.id().equals(userId)) {
            throw new ConflictException(ErrorCode.CANNOT_CHANGE_OWN_ACCOUNT);
        }
        User user = userRepository.findById(userId).orElseThrow(NotFoundException::new);
        if (user.isActive() != active) {
            user.setActive(active);
            if (active) {
                // Reactivating also clears any lockout, so the user can log in straight away.
                user.setLockedUntil(null);
                user.setFailedLoginCount(0);
            }
            auditService.record(active ? AuditAction.USER_ACTIVATED : AuditAction.USER_DEACTIVATED,
                    admin.id(), admin.role(), TARGET_USER, user.getId(), null);
        }
        return toDto(user, customerName(user), OffsetDateTime.now(clock));
    }

    @Transactional
    public TemporaryPasswordResponse resetPassword(Long userId) {
        AuthUser admin = CurrentUser.get();
        if (admin.id().equals(userId)) {
            throw new ConflictException(ErrorCode.CANNOT_CHANGE_OWN_ACCOUNT,
                    "Use Change password to update your own password.");
        }
        User user = userRepository.findById(userId).orElseThrow(NotFoundException::new);
        if (user.getRole() == Role.CUSTOMER) {
            throw new ConflictException(ErrorCode.CONFLICT, "Only staff account passwords can be reset here.");
        }

        String temporaryPassword = generateTemporaryPassword();
        user.setPasswordHash(passwordEncoder.encode(temporaryPassword));
        user.setMustChangePassword(true);
        user.setLockedUntil(null);
        user.setFailedLoginCount(0);
        auditService.record(AuditAction.PASSWORD_RESET, admin.id(), admin.role(), TARGET_USER, user.getId(), null);
        return new TemporaryPasswordResponse(temporaryPassword);
    }

    @Transactional(readOnly = true)
    public AdminDashboardDto dashboard() {
        OffsetDateTime now = OffsetDateTime.now(clock);
        OffsetDateTime dayAgo = now.minus(Duration.ofHours(24));

        Map<Role, Long> byRole = new EnumMap<>(Role.class);
        for (Role role : Role.values()) {
            byRole.put(role, 0L);
        }
        userRepository.countByRole().forEach(count -> byRole.put(count.getRole(), count.getTotal()));

        return new AdminDashboardDto(byRole,
                userRepository.countByActive(true),
                userRepository.countByActive(false),
                userRepository.countByLockedUntilAfter(now),
                auditLogRepository.countByActionAndCreatedAtAfter(AuditAction.LOGIN_SUCCESS, dayAgo),
                auditLogRepository.countByActionAndCreatedAtAfter(AuditAction.LOGIN_FAILED, dayAgo));
    }

    /** 12 characters with at least one letter, digit and symbol, so it always passes BR-10. */
    private String generateTemporaryPassword() {
        String all = LETTERS + DIGITS + SYMBOLS;
        String password;
        do {
            List<Character> chars = new ArrayList<>(TEMP_PASSWORD_LENGTH);
            chars.add(pick(LETTERS));
            chars.add(pick(DIGITS));
            chars.add(pick(SYMBOLS));
            while (chars.size() < TEMP_PASSWORD_LENGTH) {
                chars.add(pick(all));
            }
            Collections.shuffle(chars, random);
            password = chars.stream().map(String::valueOf).collect(Collectors.joining());
        } while (!PasswordPolicy.isValid(password));
        return password;
    }

    private char pick(String source) {
        return source.charAt(random.nextInt(source.length()));
    }

    private String customerName(User user) {
        if (user.getRole() != Role.CUSTOMER) {
            return null;
        }
        return patientRepository.findByUserId(user.getId()).map(Patient::getFullName).orElse(null);
    }

    private static AdminUserDto toDto(User user, String patientName, OffsetDateTime now) {
        String name = user.getRole() == Role.CUSTOMER ? patientName : user.getDisplayName();
        return new AdminUserDto(user.getId(), user.getEmail(), user.getRole(), name, user.isActive(),
                user.isLockedAt(now), user.isMustChangePassword(), user.getLastLoginAt(), user.getCreatedAt());
    }
}
