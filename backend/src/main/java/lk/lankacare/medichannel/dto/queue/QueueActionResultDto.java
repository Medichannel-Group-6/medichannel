package lk.lankacare.medichannel.dto.queue;

/** Result returned by doctor session and queue actions. */
public record QueueActionResultDto(
        Long sessionId,
        int nowServing,
        Long calledAppointmentId) {
}
