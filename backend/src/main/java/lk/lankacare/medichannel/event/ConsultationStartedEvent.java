package lk.lankacare.medichannel.event;

/** Published when a consultation room opens. */
public record ConsultationStartedEvent(Long consultationId, Long appointmentId) {
}
