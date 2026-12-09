package lk.lankacare.medichannel.dto.session;

/** Result of cancelling a session and its active bookings. */
public record CancelResultDto(Long sessionId, int cancelledAppointments) {
}
