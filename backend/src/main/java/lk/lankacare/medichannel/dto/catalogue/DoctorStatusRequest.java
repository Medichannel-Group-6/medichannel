package lk.lankacare.medichannel.dto.catalogue;

import jakarta.validation.constraints.NotNull;

/** Requested active state for a doctor profile. */
public record DoctorStatusRequest(@NotNull Boolean active) {
}
