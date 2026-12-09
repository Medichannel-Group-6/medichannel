package lk.lankacare.medichannel.dto.session;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;

/** Session details for manager lists and edits. */
public record ManagerSessionDto(
        Long id,
        OffsetDateTime createdAt,
        Long doctorId,
        Long roomId,
        LocalDate sessionDate,
        LocalTime startTime,
        LocalTime endTime,
        SessionType sessionType,
        int maxPatients,
        int minutesPerPatient,
        BigDecimal fee,
        SessionStatus status,
        int delayMinutes,
        int lastIssuedNumber,
        int nowServingNumber,
        String cancelReason,
        long version,
        OffsetDateTime updatedAt,
        String doctorName,
        String specialisationName,
        String roomName,
        int numbersLeft,
        long activeCount,
        ZonedDateTime bookingClosesAt) {
}
