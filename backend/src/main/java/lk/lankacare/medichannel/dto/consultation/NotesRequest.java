package lk.lankacare.medichannel.dto.consultation;

import jakarta.validation.constraints.Size;

/** Doctor consultation notes payload. Every field is stored encrypted at rest. */
public record NotesRequest(
        @Size(max = 2000, message = "Diagnosis must be 2000 characters or fewer.")
        String diagnosis,
        @Size(max = 2000, message = "Advice must be 2000 characters or fewer.")
        String advice,
        @Size(max = 2000, message = "Prescription must be 2000 characters or fewer.")
        String prescription) {
}
