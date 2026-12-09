package lk.lankacare.medichannel.dto.chat;

/** STOMP payload sent to /app/consultations/{id}/typing. */
public record TypingRequest(boolean typing) {
}
