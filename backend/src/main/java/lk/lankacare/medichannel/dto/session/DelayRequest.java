package lk.lankacare.medichannel.dto.session;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Requested delay to add to a session. */
public record DelayRequest(
        @NotNull @Min(5) @Max(240) Integer minutes,
        @Size(max = 255) String reason) {
}
