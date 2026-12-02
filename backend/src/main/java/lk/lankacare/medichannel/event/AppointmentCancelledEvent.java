package lk.lankacare.medichannel.event;

/** Published when a patient cancels an appointment. The number is not reused. */
public record AppointmentCancelledEvent(Long appointmentId, Long sessionId) {
}
