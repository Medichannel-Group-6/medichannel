package lk.lankacare.medichannel.event;

/** Published when the doctor ends a consultation (m4). */
public record ConsultationEndedEvent(Long consultationId) {
}
