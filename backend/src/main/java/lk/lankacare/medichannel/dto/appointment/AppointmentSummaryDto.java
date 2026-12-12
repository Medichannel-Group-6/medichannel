package lk.lankacare.medichannel.dto.appointment;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;

import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.PaymentStatus;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;

public record AppointmentSummaryDto(
        Long id,
        String bookingRef,
        int appointmentNumber,
        AppointmentStatus status,
        PaymentStatus paymentStatus,
        Long sessionId,
        LocalDate sessionDate,
        LocalTime startTime,
        SessionType sessionType,
        String doctorName,
        String specialisationName,
        ZonedDateTime estimatedTime,
        SessionStatus sessionStatus) {
}
