package lk.lankacare.medichannel.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lk.lankacare.medichannel.entity.enums.NotificationType;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * In-app notification. title and message must never contain medical data.
 * sessionId and appointmentId are plain ids (FK in the schema) because the UI only links to them.
 */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "notifications")
public class Notification extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private NotificationType type;

    @Column(nullable = false, length = 100)
    private String title;

    @Column(nullable = false, length = 255)
    private String message;

    @Column(name = "session_id")
    private Long sessionId;

    @Column(name = "appointment_id")
    private Long appointmentId;

    /** Named isRead so derived queries like findByUserIdAndIsReadFalse work. */
    @Column(name = "is_read", nullable = false)
    private boolean isRead;

    public Notification(User user, NotificationType type, String title, String message,
                        Long sessionId, Long appointmentId) {
        this.user = user;
        this.type = type;
        this.title = title;
        this.message = message;
        this.sessionId = sessionId;
        this.appointmentId = appointmentId;
    }
}
