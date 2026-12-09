package lk.lankacare.medichannel.dto.chat;

import java.time.OffsetDateTime;

import lk.lankacare.medichannel.entity.ChatMessage;
import lk.lankacare.medichannel.entity.enums.Role;

/** Historical chat message returned by GET /api/consultations/{id}/messages. */
public record ChatMessageDto(
        Long id,
        Long consultationId,
        Role senderRole,
        String content,
        OffsetDateTime sentAt) {

    public static ChatMessageDto from(ChatMessage message) {
        return new ChatMessageDto(
                message.getId(),
                message.getConsultation().getId(),
                message.getSenderRole(),
                message.getContent(),
                message.getSentAt());
    }
}
