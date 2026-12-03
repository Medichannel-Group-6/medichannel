package lk.lankacare.medichannel.dto.auth;

import java.time.LocalDate;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lk.lankacare.medichannel.entity.enums.Gender;
import lk.lankacare.medichannel.security.StrongPassword;

/** Public sign-up. Always creates a CUSTOMER account with its patient profile (BR-10 rules). */
public record RegisterRequest(
        @NotBlank(message = "Enter your full name.")
        @Size(min = 3, max = 120, message = "Full name must be 3 to 120 characters.")
        String fullName,

        @NotBlank(message = "Enter your NIC number.")
        @Pattern(regexp = "^([0-9]{9}[VvXx]|[0-9]{12})$",
                message = "Enter a valid NIC: 9 digits and V or X, or 12 digits.")
        String nic,

        @NotNull(message = "Enter your date of birth.")
        @Past(message = "Date of birth must be in the past.")
        LocalDate dateOfBirth,

        @NotNull(message = "Select your gender.")
        Gender gender,

        @NotBlank(message = "Enter your mobile number.")
        @Pattern(regexp = "^07[0-9]{8}$", message = "Enter a mobile number like 0771234567.")
        String phone,

        @NotBlank(message = "Enter your email address.")
        @Email(message = "Enter a valid email address.")
        @Size(max = 120, message = "Email must be 120 characters or fewer.")
        String email,

        @NotBlank(message = "Enter your address.")
        @Size(min = 5, max = 255, message = "Address must be 5 to 255 characters.")
        String address,

        @NotBlank(message = "Enter a password.")
        @StrongPassword
        String password) {
}
