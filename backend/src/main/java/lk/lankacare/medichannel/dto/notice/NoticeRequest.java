package lk.lankacare.medichannel.dto.notice;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Validated plain-text fields for creating or updating a notice. */
public record NoticeRequest(
        @NotBlank @Size(min = 3, max = 150) String title,
        @NotBlank @Size(min = 3, max = 4000) String body) {
}
