package lk.lankacare.medichannel.event;

import java.util.List;

/** Published when a manager cancels a session; also audited as SESSION_CANCELLED. */
public record SessionCancelledEvent(Long sessionId, List<Long> cancelledAppointmentIds) {
}
