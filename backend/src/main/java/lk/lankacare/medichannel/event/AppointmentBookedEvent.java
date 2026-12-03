package lk.lankacare.medichannel.event;

/** Published after a booking issues an appointment number. */
public record AppointmentBookedEvent(Long appointmentId, Long sessionId) {
}
