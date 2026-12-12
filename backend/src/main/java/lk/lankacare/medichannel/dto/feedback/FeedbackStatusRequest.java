package lk.lankacare.medichannel.dto.feedback;

import jakarta.validation.constraints.NotNull;
import lk.lankacare.medichannel.entity.enums.FeedbackStatus;

public record FeedbackStatusRequest(@NotNull FeedbackStatus status) {
}
