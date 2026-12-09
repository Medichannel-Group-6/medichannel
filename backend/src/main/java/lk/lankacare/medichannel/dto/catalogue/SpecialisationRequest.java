package lk.lankacare.medichannel.dto.catalogue;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Validated specialisation create/update payload. */
public record SpecialisationRequest(
        @NotBlank @Size(max = 80) String name,
        @Size(max = 255) String description) {
}
