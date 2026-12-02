package lk.lankacare.medichannel.dto.admin;

import java.time.OffsetDateTime;

import lk.lankacare.medichannel.entity.AuditLog;
import lk.lankacare.medichannel.entity.enums.AuditAction;
import lk.lankacare.medichannel.entity.enums.Role;

public record AuditLogDto(
        Long id,
        Long actorUserId,
        Role actorRole,
        AuditAction action,
        String targetType,
        Long targetId,
        String ipAddress,
        String details,
        OffsetDateTime createdAt) {

    public static AuditLogDto from(AuditLog log) {
        return new AuditLogDto(log.getId(), log.getActorUserId(), log.getActorRole(), log.getAction(),
                log.getTargetType(), log.getTargetId(), log.getIpAddress(), log.getDetails(), log.getCreatedAt());
    }
}
