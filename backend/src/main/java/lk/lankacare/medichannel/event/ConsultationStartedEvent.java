package lk.lankacare.medichannel.event;

/** Published when a consultation room opens (m4). */
public record ConsultationStartedEvent(Long consultationId, Long appointmentId) {
}
