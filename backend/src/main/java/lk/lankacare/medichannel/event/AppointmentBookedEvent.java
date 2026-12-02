package lk.lankacare.medichannel.event;

/** Published by booking (m3) after a number is issued. */
public record AppointmentBookedEvent(Long appointmentId, Long sessionId) {
}
