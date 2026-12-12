package lk.lankacare.medichannel.dto.appointment;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record BookRequest(
        @NotNull @Positive Long sessionId,
        @NotBlank @Size(min = 3, max = 500) String reason) {
}
