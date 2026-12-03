package lk.lankacare.medichannel.event;

/** Published when the doctor ends a consultation. */
public record ConsultationEndedEvent(Long consultationId) {
}
