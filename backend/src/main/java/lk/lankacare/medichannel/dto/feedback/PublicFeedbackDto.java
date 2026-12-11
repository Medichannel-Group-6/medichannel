package lk.lankacare.medichannel.dto.feedback;

import java.time.OffsetDateTime;

public record PublicFeedbackDto(
        Integer rating,
        String comment,
        OffsetDateTime createdAt,
        String author) {
}
