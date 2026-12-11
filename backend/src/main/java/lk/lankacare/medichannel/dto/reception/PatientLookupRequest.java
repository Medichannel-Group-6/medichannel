package lk.lankacare.medichannel.dto.reception;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record PatientLookupRequest(
        @NotBlank @Pattern(regexp = "^([0-9]{9}[VvXx]|[0-9]{12})$") String nic) {
}
