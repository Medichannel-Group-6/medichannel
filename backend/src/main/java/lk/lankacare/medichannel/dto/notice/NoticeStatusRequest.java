package lk.lankacare.medichannel.dto.notice;

import jakarta.validation.constraints.NotNull;
import lk.lankacare.medichannel.entity.enums.NoticeStatus;

/** Requested notice status transition. */
public record NoticeStatusRequest(@NotNull NoticeStatus status) {
}
