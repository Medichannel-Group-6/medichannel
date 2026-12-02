package lk.lankacare.medichannel.dto.auth;

import lk.lankacare.medichannel.entity.enums.Role;

/** What the frontend knows about the logged-in user. displayName is the patient's name for customers. */
public record AuthUserDto(Long id, Role role, String displayName, boolean mustChangePassword) {
}
