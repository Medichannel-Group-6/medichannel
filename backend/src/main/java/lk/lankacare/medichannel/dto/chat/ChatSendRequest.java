package lk.lankacare.medichannel.dto.chat;

/** STOMP payload sent to /app/consultations/{id}/send. */
public record ChatSendRequest(String content) {
}
