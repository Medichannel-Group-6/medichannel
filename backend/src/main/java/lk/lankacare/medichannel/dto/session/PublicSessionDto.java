package lk.lankacare.medichannel.dto.session;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;

/** Public session availability and booking details. */
public record PublicSessionDto(
        Long id,
        Long doctorId,
        String doctorName,
        String specialisationName,
        LocalDate sessionDate,
        LocalTime startTime,
        LocalTime endTime,
        SessionType sessionType,
        String roomName,
        BigDecimal fee,
        SessionStatus status,
        int delayMinutes,
        int maxPatients,
        int numbersLeft,
        long activeCount,
        ZonedDateTime nextEstimatedTime,
        boolean bookingOpen,
        ZonedDateTime bookingClosesAt) {
}
