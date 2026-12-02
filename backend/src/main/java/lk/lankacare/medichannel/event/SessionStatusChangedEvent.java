package lk.lankacare.medichannel.event;

/** Published on any session status change (m2, m4). */
public record SessionStatusChangedEvent(Long sessionId, String status) {
}
