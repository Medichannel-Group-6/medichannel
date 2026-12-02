package lk.lankacare.medichannel.event;

/** Published on any session status change. */
public record SessionStatusChangedEvent(Long sessionId, String status) {
}
