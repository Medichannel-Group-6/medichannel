package lk.lankacare.medichannel.dto.admin;

import jakarta.validation.constraints.NotNull;

public record UpdateStatusRequest(
        @NotNull(message = "Choose active or inactive.")
        Boolean active) {
}
