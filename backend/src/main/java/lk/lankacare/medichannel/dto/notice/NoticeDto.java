package lk.lankacare.medichannel.dto.notice;

import java.time.OffsetDateTime;
import lk.lankacare.medichannel.entity.enums.NoticeStatus;

/** Notice data returned by public and manager endpoints. */
public record NoticeDto(
        Long id,
        String title,
        String body,
        NoticeStatus status,
        OffsetDateTime publishedAt,
        OffsetDateTime updatedAt) {
}
