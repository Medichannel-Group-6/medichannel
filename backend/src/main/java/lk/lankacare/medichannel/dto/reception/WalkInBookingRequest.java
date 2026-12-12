package lk.lankacare.medichannel.dto.reception;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record WalkInBookingRequest(
        @NotNull @Positive Long sessionId,
        Long patientId,
        @Valid NewWalkInPatient newPatient,
        @Size(max = 500) String reason) {

    @AssertTrue(message = "Provide exactly one of patientId or newPatient.")
    public boolean isPatientSourceValid() {
        return (patientId == null) != (newPatient == null);
    }
}
