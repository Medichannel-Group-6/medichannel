package lk.lankacare.medichannel.dto.realtime;

import java.time.OffsetDateTime;

import lk.lankacare.medichannel.entity.enums.SessionStatus;

/** Live session queue payload broadcast on /topic/sessions/{id}/queue (RT-01). */
public record QueueMessage(
        Long sessionId,
        SessionStatus status,
        int nowServing,
        int delayMinutes,
        OffsetDateTime updatedAt) {
}
