package lk.lankacare.medichannel.common.response;

import java.time.OffsetDateTime;
import java.util.List;

/** The single error body every endpoint returns (PROJECT_KNOWLEDGE section 11). */
public record ErrorResponse(
        OffsetDateTime timestamp,
        int status,
        String error,
        String code,
        String message,
        String path,
        List<FieldErrorItem> fieldErrors) {
}
