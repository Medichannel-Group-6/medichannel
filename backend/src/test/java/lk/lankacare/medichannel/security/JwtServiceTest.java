package lk.lankacare.medichannel.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import lk.lankacare.medichannel.common.util.TimeUtil;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.Role;

class JwtServiceTest {

    private static final String SECRET = "test-secret-that-is-long-enough-for-hs256-signing-0123456789";
    private static final Instant NOW = Instant.parse("2026-12-03T04:30:00Z");

    private final JwtService jwt = service(Clock.fixed(NOW, TimeUtil.COLOMBO));

    @Test
    void validAccessTokenParsesToAuthUser() {
        JwtService.IssuedToken issued = jwt.createAccessToken(user(42L, Role.MANAGER, true));

        Claims claims = jwt.parseAccessToken(issued.token());
        AuthUser authUser = jwt.toAuthUser(claims);

        assertThat(authUser).isEqualTo(new AuthUser(42L, Role.MANAGER, true));
        assertThat(issued.expiresAt().toInstant()).isEqualTo(NOW.plus(120, ChronoUnit.MINUTES));
    }

    @Test
    void expiredTokenIsRejected() {
        String token = jwt.createAccessToken(user(1L, Role.CUSTOMER, false)).token();
        JwtService later = service(Clock.fixed(NOW.plus(121, ChronoUnit.MINUTES), TimeUtil.COLOMBO));

        assertThatThrownBy(() -> later.parseAccessToken(token)).isInstanceOf(JwtException.class);
    }

    @Test
    void wsTicketIsNotAnAccessToken() {
        String ticket = jwt.createWsTicket(new AuthUser(7L, Role.DOCTOR, false));

        assertThatThrownBy(() -> jwt.parseAccessToken(ticket)).isInstanceOf(JwtException.class);
        assertThat(jwt.toAuthUser(jwt.parseWsTicket(ticket)).id()).isEqualTo(7L);
    }

    @Test
    void wsTicketExpiresAfterSixtySeconds() {
        String ticket = jwt.createWsTicket(new AuthUser(7L, Role.DOCTOR, false));
        JwtService later = service(Clock.fixed(NOW.plusSeconds(61), TimeUtil.COLOMBO));

        assertThatThrownBy(() -> later.parseWsTicket(ticket)).isInstanceOf(JwtException.class);
    }

    @Test
    void accessTokenIsNotAWsTicket() {
        String token = jwt.createAccessToken(user(1L, Role.CUSTOMER, false)).token();

        assertThatThrownBy(() -> jwt.parseWsTicket(token)).isInstanceOf(JwtException.class);
    }

    @Test
    void tokenSignedWithAnotherSecretIsRejected() {
        JwtService other = new JwtService(SECRET + "-other", 120, Clock.fixed(NOW, TimeUtil.COLOMBO));
        String token = other.createAccessToken(user(1L, Role.ADMIN, false)).token();

        assertThatThrownBy(() -> jwt.parseAccessToken(token)).isInstanceOf(JwtException.class);
    }

    @Test
    void shortSecretFailsFast() {
        assertThatThrownBy(() -> new JwtService("too-short", 120, Clock.systemUTC()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageNotContaining("too-short");
    }

    @Test
    void passwordPolicyFollowsBr10() {
        assertThat(PasswordPolicy.isValid("Abcdef1!")).isTrue();
        assertThat(PasswordPolicy.isValid("Abc1!")).isFalse();
        assertThat(PasswordPolicy.isValid("Abcdefgh1")).isFalse();
        assertThat(PasswordPolicy.isValid("Abcdefgh!")).isFalse();
        assertThat(PasswordPolicy.isValid("12345678!")).isFalse();
        assertThat(PasswordPolicy.isValid(null)).isFalse();
    }

    private static JwtService service(Clock clock) {
        return new JwtService(SECRET, 120, clock);
    }

    private static User user(Long id, Role role, boolean mustChange) {
        User user = new User("x@example.test", "hash", "pw", role, "Test");
        user.setMustChangePassword(mustChange);
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }
}
