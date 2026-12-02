package lk.lankacare.medichannel.event;

/** Published when a manager adds a delay. */
public record SessionDelayedEvent(Long sessionId, int delayMinutes) {
}
