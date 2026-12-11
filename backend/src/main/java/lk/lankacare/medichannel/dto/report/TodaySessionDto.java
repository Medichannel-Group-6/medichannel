package lk.lankacare.medichannel.dto.report;

import java.time.LocalTime;

import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;

public record TodaySessionDto(
        Long sessionId,
        String doctorName,
        LocalTime startTime,
        LocalTime endTime,
        SessionType sessionType,
        String roomName,
        SessionStatus status,
        int nowServing,
        int delayMinutes,
        long booked,
        long arrived,
        long completed,
        long noShow,
        long cancelled) {
}
