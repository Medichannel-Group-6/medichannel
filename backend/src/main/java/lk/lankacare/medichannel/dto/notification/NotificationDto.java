package lk.lankacare.medichannel.dto.notification;

import java.time.OffsetDateTime;

import lk.lankacare.medichannel.entity.Notification;
import lk.lankacare.medichannel.entity.enums.NotificationType;

/** User-facing in-app notification payload (REST and /user/queue/notifications). */
public record NotificationDto(
        Long id,
        NotificationType type,
        String title,
        String message,
        Long sessionId,
        Long appointmentId,
        OffsetDateTime createdAt,
        boolean read) {

    public static NotificationDto from(Notification notification) {
        return new NotificationDto(
                notification.getId(),
                notification.getType(),
                notification.getTitle(),
                notification.getMessage(),
                notification.getSessionId(),
                notification.getAppointmentId(),
                notification.getCreatedAt(),
                notification.isRead());
    }
}
