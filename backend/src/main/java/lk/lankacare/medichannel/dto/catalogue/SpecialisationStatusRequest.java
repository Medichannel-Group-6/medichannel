package lk.lankacare.medichannel.dto.catalogue;

import jakarta.validation.constraints.NotNull;

/** Requested active state for a specialisation. */
public record SpecialisationStatusRequest(@NotNull Boolean active) {
}
