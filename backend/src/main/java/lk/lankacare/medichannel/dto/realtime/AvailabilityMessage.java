package lk.lankacare.medichannel.dto.realtime;

import lk.lankacare.medichannel.entity.enums.SessionStatus;

/** Live session availability payload broadcast on /topic/sessions/{id}/availability (RT-02). */
public record AvailabilityMessage(
        Long sessionId,
        int numbersLeft,
        long activeCount,
        int maxPatients,
        int lastIssuedNumber,
        SessionStatus status) {
}
