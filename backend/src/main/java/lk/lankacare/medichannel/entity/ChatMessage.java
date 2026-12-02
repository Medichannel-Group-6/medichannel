package lk.lankacare.medichannel.entity;

import java.time.OffsetDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lk.lankacare.medichannel.crypto.EncryptedStringConverter;
import lk.lankacare.medichannel.entity.enums.Role;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** One chat line in an online consultation. Content is encrypted; messages are never edited. */
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "chat_messages")
public class ChatMessage extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "consultation_id", nullable = false)
    private Consultation consultation;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "sender_user_id", nullable = false)
    private User sender;

    @Enumerated(EnumType.STRING)
    @Column(name = "sender_role", nullable = false, length = 20)
    private Role senderRole;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "content_enc", nullable = false)
    private String content;

    @Column(name = "sent_at", nullable = false)
    private OffsetDateTime sentAt;

    public ChatMessage(Consultation consultation, User sender, Role senderRole, String content,
                       OffsetDateTime sentAt) {
        this.consultation = consultation;
        this.sender = sender;
        this.senderRole = senderRole;
        this.content = content;
        this.sentAt = sentAt;
    }
}
