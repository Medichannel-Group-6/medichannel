package lk.lankacare.medichannel.dto.reception;

import java.time.LocalDate;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lk.lankacare.medichannel.entity.enums.Gender;

public record NewWalkInPatient(
        @NotBlank @Size(min = 3, max = 120) String fullName,
        @NotBlank @Pattern(regexp = "^([0-9]{9}[VvXx]|[0-9]{12})$") String nic,
        @NotNull LocalDate dateOfBirth,
        @NotNull Gender gender,
        @NotBlank @Pattern(regexp = "^07[0-9]{8}$") String phone,
        @NotBlank @Size(min = 5, max = 255) String address) {
}
