package lk.lankacare.medichannel.dto.feedback;

import java.time.OffsetDateTime;

import lk.lankacare.medichannel.entity.enums.FeedbackStatus;

public record ManagerFeedbackDto(
        Long id,
        String doctorName,
        Integer rating,
        String comment,
        FeedbackStatus status,
        OffsetDateTime createdAt,
        String appointmentRef) {
}
