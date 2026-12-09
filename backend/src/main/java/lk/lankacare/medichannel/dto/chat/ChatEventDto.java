package lk.lankacare.medichannel.dto.chat;

import java.time.OffsetDateTime;

import lk.lankacare.medichannel.entity.enums.Role;

/** Real-time event broadcast on /topic/consultations/{id} (RT-03). */
public record ChatEventDto(
        String type,
        Long consultationId,
        Long messageId,
        Role senderRole,
        String content,
        Boolean typing,
        Boolean online,
        OffsetDateTime sentAt) {

    public static ChatEventDto message(Long consultationId, Long messageId, Role senderRole,
                                       String content, OffsetDateTime sentAt) {
        return new ChatEventDto("MESSAGE", consultationId, messageId, senderRole, content, null, null, sentAt);
    }

    public static ChatEventDto typing(Long consultationId, Role senderRole, boolean typing, OffsetDateTime sentAt) {
        return new ChatEventDto("TYPING", consultationId, null, senderRole, null, typing, null, sentAt);
    }

    public static ChatEventDto presence(Long consultationId, Role senderRole, boolean online, OffsetDateTime sentAt) {
        return new ChatEventDto("PRESENCE", consultationId, null, senderRole, null, null, online, sentAt);
    }

    public static ChatEventDto ended(Long consultationId, OffsetDateTime sentAt) {
        return new ChatEventDto("ENDED", consultationId, null, null, null, null, null, sentAt);
    }
}
