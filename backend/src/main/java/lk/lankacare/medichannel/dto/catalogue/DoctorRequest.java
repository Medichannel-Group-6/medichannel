package lk.lankacare.medichannel.dto.catalogue;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

/** Validated doctor profile create/update payload. */
public record DoctorRequest(
        @Positive Long userId,
        @NotBlank @Size(max = 120) String fullName,
        @NotBlank @Size(max = 20) String slmcRegNo,
        @NotNull @Positive Long specialisationId,
        @NotBlank @Size(max = 255) String qualifications,
        @NotNull @DecimalMin("0.00") @Digits(integer = 8, fraction = 2) BigDecimal fee,
        @Size(max = 1000) String bio) {
}
