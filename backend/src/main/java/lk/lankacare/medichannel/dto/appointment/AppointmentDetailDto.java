package lk.lankacare.medichannel.dto.appointment;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;

import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.PaymentMethod;
import lk.lankacare.medichannel.entity.enums.PaymentStatus;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;

public record AppointmentDetailDto(
        Long id,
        String bookingRef,
        int appointmentNumber,
        AppointmentStatus status,
        PaymentStatus paymentStatus,
        PaymentMethod paymentMethod,
        BigDecimal paidAmount,
        Long sessionId,
        LocalDate sessionDate,
        LocalTime startTime,
        SessionType sessionType,
        String doctorName,
        String specialisationName,
        String roomName,
        BigDecimal fee,
        String reason,
        OffsetDateTime createdAt,
        ZonedDateTime estimatedTime,
        int nowServing,
        int patientsBefore,
        SessionStatus sessionStatus,
        Long consultationId,
        boolean canCancel,
        boolean canGiveFeedback) {
}
