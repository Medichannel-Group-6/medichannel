package lk.lankacare.medichannel.dto.admin;

import java.time.OffsetDateTime;

import lk.lankacare.medichannel.entity.enums.Role;

/** Account details for the admin user list. No medical data. displayName is the patient name for customers. */
public record AdminUserDto(
        Long id,
        String email,
        Role role,
        String displayName,
        boolean active,
        boolean locked,
        boolean mustChangePassword,
        OffsetDateTime lastLoginAt,
        OffsetDateTime createdAt) {
}
