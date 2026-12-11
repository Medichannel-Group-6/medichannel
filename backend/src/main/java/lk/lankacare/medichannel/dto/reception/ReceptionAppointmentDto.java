package lk.lankacare.medichannel.dto.reception;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;

import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.PaymentMethod;
import lk.lankacare.medichannel.entity.enums.PaymentStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;

public record ReceptionAppointmentDto(
        Long id,
        String bookingRef,
        int appointmentNumber,
        String patientName,
        String patientNic,
        String patientPhone,
        boolean walkIn,
        Long sessionId,
        String doctorName,
        LocalDate sessionDate,
        LocalTime startTime,
        SessionType sessionType,
        String roomName,
        AppointmentStatus status,
        PaymentStatus paymentStatus,
        PaymentMethod paymentMethod,
        BigDecimal paidAmount,
        BigDecimal fee,
        ZonedDateTime estimatedTime,
        OffsetDateTime createdAt) {
}
