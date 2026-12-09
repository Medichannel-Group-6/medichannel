package lk.lankacare.medichannel.dto.session;

import java.time.LocalDate;
import java.time.LocalTime;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;

/** Schedule and appointment counts visible to the session's doctor. */
public record DoctorSessionDto(
        Long id,
        LocalDate date,
        LocalTime startTime,
        LocalTime endTime,
        SessionType type,
        String roomName,
        SessionStatus status,
        long booked,
        long arrived,
        long completed,
        int nowServing) {
}
