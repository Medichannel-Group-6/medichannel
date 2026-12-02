package lk.lankacare.medichannel.security;

import java.security.Principal;

import lk.lankacare.medichannel.entity.enums.Role;

/** The logged-in user taken from the JWT. Used as the Spring Security and STOMP principal. */
public record AuthUser(Long id, Role role, boolean mustChangePassword) implements Principal {

    @Override
    public String getName() {
        return String.valueOf(id);
    }
}
