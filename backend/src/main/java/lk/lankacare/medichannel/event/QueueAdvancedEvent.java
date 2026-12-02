package lk.lankacare.medichannel.event;

/** Published when the doctor calls the next patient (m4). */
public record QueueAdvancedEvent(Long sessionId, int nowServing, Long calledAppointmentId) {
}
