package lk.lankacare.medichannel.event;

/** Published when the doctor calls the next patient. */
public record QueueAdvancedEvent(Long sessionId, int nowServing, Long calledAppointmentId) {
}
