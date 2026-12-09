package lk.lankacare.medichannel.dto.queue;

import java.time.OffsetDateTime;

import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.PaymentStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;

/**
 * Row in a doctor's session queue view. Contains reason for visit, so this DTO is returned
 * strictly to the treating doctor.
 */
public record DoctorPatientRowDto(
        Long appointmentId,
        int appointmentNumber,
        String patientName,
        SessionType sessionType,
        AppointmentStatus status,
        boolean checkedIn,
        PaymentStatus paymentStatus,
        String reason,
        OffsetDateTime estimatedTime,
        Long consultationId) {
}
