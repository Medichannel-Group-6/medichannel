package lk.lankacare.medichannel.dto.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank(message = "Enter your email address.")
        @Size(max = 120, message = "Email must be 120 characters or fewer.")
        String email,

        @NotBlank(message = "Enter your password.")
        @Size(max = 128, message = "Password is too long.")
        String password) {
}
