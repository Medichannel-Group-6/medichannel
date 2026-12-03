package lk.lankacare.medichannel.dto.admin;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lk.lankacare.medichannel.entity.enums.Role;

/** Admins create staff accounts only. Customers always sign up themselves. */
public record CreateStaffRequest(
        @NotBlank(message = "Enter an email address.")
        @Email(message = "Enter a valid email address.")
        @Size(max = 120, message = "Email must be 120 characters or fewer.")
        String email,

        @NotBlank(message = "Enter a display name of 2 to 120 characters.")
        @Size(min = 2, max = 120, message = "Enter a display name of 2 to 120 characters.")
        String displayName,

        @NotNull(message = "Choose a role.")
        StaffRole role) {

    /** The only roles an admin can create. Any other value is rejected when the JSON is read. */
    public enum StaffRole {
        DOCTOR,
        MANAGER;

        public Role toRole() {
            return Role.valueOf(name());
        }
    }
}
