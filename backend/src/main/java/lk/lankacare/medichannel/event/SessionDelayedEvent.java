package lk.lankacare.medichannel.event;

/** Published when a manager adds a delay (m2). */
public record SessionDelayedEvent(Long sessionId, int delayMinutes) {
}
