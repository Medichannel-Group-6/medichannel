package lk.lankacare.medichannel.security;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Date;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.JwtParser;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import lk.lankacare.medichannel.common.util.TimeUtil;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.Role;

/**
 * Signs and verifies HS256 tokens. The key is the UTF-8 bytes of JWT_SECRET, the same value the
 * Next.js middleware uses with jose, so both sides can verify the session cookie.
 */
@Service
public class JwtService {

    public static final int MIN_SECRET_LENGTH = 48;
    public static final Duration WS_TICKET_TTL = Duration.ofSeconds(60);

    private static final String CLAIM_ROLE = "role";
    private static final String CLAIM_MCP = "mcp";
    private static final String CLAIM_TYPE = "typ";
    private static final String TYPE_WS = "ws";

    private final SecretKey key;
    private final Duration accessTtl;
    private final Clock clock;
    private final JwtParser parser;

    public JwtService(@Value("${app.jwt.secret:}") String secret,
                      @Value("${app.jwt.expiry-minutes:120}") long expiryMinutes,
                      Clock clock) {
        if (secret == null || secret.length() < MIN_SECRET_LENGTH) {
            throw new IllegalStateException(
                    "app.jwt.secret (JWT_SECRET) must be at least " + MIN_SECRET_LENGTH + " characters");
        }
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.accessTtl = Duration.ofMinutes(expiryMinutes);
        this.clock = clock;
        // Expiry is checked against the injected clock, not the system clock.
        this.parser = Jwts.parser()
                .verifyWith(key)
                .clock(() -> Date.from(clock.instant()))
                .build();
    }

    public IssuedToken createAccessToken(User user) {
        Instant now = clock.instant();
        Instant expiresAt = now.plus(accessTtl);
        String token = Jwts.builder()
                .subject(String.valueOf(user.getId()))
                .claim(CLAIM_ROLE, user.getRole().name())
                .claim(CLAIM_MCP, user.isMustChangePassword())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt))
                .signWith(key, Jwts.SIG.HS256)
                .compact();
        return new IssuedToken(token, OffsetDateTime.ofInstant(expiresAt, TimeUtil.COLOMBO));
    }

    /** Short-lived ticket for the STOMP CONNECT header. Marked typ=ws so REST refuses it. */
    public String createWsTicket(AuthUser user) {
        Instant now = clock.instant();
        return Jwts.builder()
                .subject(String.valueOf(user.id()))
                .claim(CLAIM_ROLE, user.role().name())
                .claim(CLAIM_MCP, user.mustChangePassword())
                .claim(CLAIM_TYPE, TYPE_WS)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(WS_TICKET_TTL)))
                .signWith(key, Jwts.SIG.HS256)
                .compact();
    }

    /** Verifies signature and expiry. Throws JwtException for any invalid token. */
    public Claims parse(String token) {
        return parser.parseSignedClaims(token).getPayload();
    }

    /** For REST: a WebSocket ticket is not accepted as an access token. */
    public Claims parseAccessToken(String token) {
        Claims claims = parse(token);
        if (TYPE_WS.equals(claims.get(CLAIM_TYPE, String.class))) {
            throw new JwtException("Invalid token");
        }
        return claims;
    }

    /** For the STOMP interceptor: only typ=ws tickets are accepted. */
    public Claims parseWsTicket(String token) {
        Claims claims = parse(token);
        if (!TYPE_WS.equals(claims.get(CLAIM_TYPE, String.class))) {
            throw new JwtException("Invalid token");
        }
        return claims;
    }

    public AuthUser toAuthUser(Claims claims) {
        Boolean mcp = claims.get(CLAIM_MCP, Boolean.class);
        return new AuthUser(Long.valueOf(claims.getSubject()),
                Role.valueOf(claims.get(CLAIM_ROLE, String.class)),
                Boolean.TRUE.equals(mcp));
    }

    public record IssuedToken(String token, OffsetDateTime expiresAt) {
    }
}
