package lk.lankacare.medichannel.dto.consultation;

import java.time.LocalDate;
import java.time.OffsetDateTime;

import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.Consultation;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.enums.ConsultationStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;

/**
 * Private consultation record containing decrypted medical fields.
 * Returned strictly to the patient of the appointment or the treating doctor.
 */
public record ConsultationDto(
        Long id,
        Long appointmentId,
        Long sessionId,
        int appointmentNumber,
        String bookingRef,
        ConsultationStatus status,
        SessionType sessionType,
        LocalDate sessionDate,
        String doctorName,
        String specialisationName,
        String patientName,
        String reason,
        String diagnosis,
        String advice,
        String prescription,
        OffsetDateTime startedAt,
        OffsetDateTime endedAt) {

    public static ConsultationDto from(Consultation consultation) {
        Appointment appointment = consultation.getAppointment();
        Session session = appointment.getSession();
        return new ConsultationDto(
                consultation.getId(),
                appointment.getId(),
                session.getId(),
                appointment.getAppointmentNumber(),
                appointment.getBookingRef(),
                consultation.getStatus(),
                session.getSessionType(),
                session.getSessionDate(),
                consultation.getDoctor().getFullName(),
                consultation.getDoctor().getSpecialisation().getName(),
                consultation.getPatient().getFullName(),
                appointment.getReason(),
                consultation.getDiagnosis(),
                consultation.getAdvice(),
                consultation.getPrescription(),
                consultation.getStartedAt(),
                consultation.getEndedAt());
    }
}
