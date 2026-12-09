package lk.lankacare.medichannel.dto.session;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Required reason for cancelling a session. */
public record CancelRequest(
        @NotBlank @Size(min = 3, max = 255) String reason) {
}
