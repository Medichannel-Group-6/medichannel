package lk.lankacare.medichannel.dto.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lk.lankacare.medichannel.security.StrongPassword;

public record ChangePasswordRequest(
        @NotBlank(message = "Enter your current password.")
        @Size(max = 128, message = "Password is too long.")
        String currentPassword,

        @NotBlank(message = "Enter a new password.")
        @StrongPassword
        String newPassword) {
}
