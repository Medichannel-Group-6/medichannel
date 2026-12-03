package lk.lankacare.medichannel.dto.auth;

import java.time.OffsetDateTime;

/** Returned to the Next.js login route only; it stores the token in an httpOnly cookie. */
public record LoginResponse(String token, OffsetDateTime expiresAt, AuthUserDto user) {
}
