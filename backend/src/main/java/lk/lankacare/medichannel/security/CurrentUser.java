package lk.lankacare.medichannel.security;

import java.util.Optional;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import lk.lankacare.medichannel.common.exception.ApiException;
import lk.lankacare.medichannel.common.exception.ErrorCode;

/** The user of the current request, as set by JwtAuthFilter. */
public final class CurrentUser {

    private CurrentUser() {
    }

    /** The logged-in user, or 401 UNAUTHENTICATED if there is none. */
    public static AuthUser get() {
        return find().orElseThrow(() -> new ApiException(ErrorCode.UNAUTHENTICATED));
    }

    public static Optional<AuthUser> find() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof AuthUser user) {
            return Optional.of(user);
        }
        return Optional.empty();
    }
}
