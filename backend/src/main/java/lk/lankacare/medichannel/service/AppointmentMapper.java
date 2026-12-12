package lk.lankacare.medichannel.service;

import java.time.ZonedDateTime;

import org.springframework.stereotype.Component;

import lk.lankacare.medichannel.dto.appointment.AppointmentDetailDto;
import lk.lankacare.medichannel.dto.appointment.AppointmentSummaryDto;
import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.ConsultationRepository;
import lk.lankacare.medichannel.repository.FeedbackRepository;

@Component
public class AppointmentMapper {

    private final ConsultationRepository consultationRepository;
    private final FeedbackRepository feedbackRepository;
    private final AppointmentPolicy appointmentPolicy;
    private final AppointmentRepository appointmentRepository;

    public AppointmentMapper(ConsultationRepository consultationRepository, FeedbackRepository feedbackRepository,
                             AppointmentPolicy appointmentPolicy, AppointmentRepository appointmentRepository) {
        this.consultationRepository = consultationRepository;
        this.feedbackRepository = feedbackRepository;
        this.appointmentPolicy = appointmentPolicy;
        this.appointmentRepository = appointmentRepository;
    }

    public AppointmentDetailDto toDetail(Appointment appointment, ZonedDateTime now) {
        Session session = appointment.getSession();
        int patientsBefore = appointment.getStatus() == AppointmentStatus.CANCELLED ? 0
                : countPatientsBefore(appointment, session);
        Long consultationId = consultationRepository.findByAppointmentId(appointment.getId())
                .map(consultation -> consultation.getId()).orElse(null);
        boolean canGiveFeedback = appointment.getStatus() == AppointmentStatus.COMPLETED
                && !feedbackRepository.existsByAppointmentId(appointment.getId());

        return new AppointmentDetailDto(appointment.getId(), appointment.getBookingRef(),
                appointment.getAppointmentNumber(), appointment.getStatus(), appointment.getPaymentStatus(),
                appointment.getPaymentMethod(), appointment.getPaidAmount(), session.getId(),
                session.getSessionDate(), session.getStartTime(), session.getSessionType(),
                session.getDoctor().getFullName(), session.getDoctor().getSpecialisation().getName(),
                session.getRoom() == null ? null : session.getRoom().getName(), session.getFee(),
                appointment.getReason(), appointment.getCreatedAt(), session.estimatedTimeFor(
                        appointment.getAppointmentNumber()), session.getNowServingNumber(), patientsBefore,
                session.getStatus(), consultationId, appointmentPolicy.canPatientCancel(appointment, now),
                canGiveFeedback);
    }

    public AppointmentSummaryDto toSummary(Appointment appointment) {
        Session session = appointment.getSession();
        return new AppointmentSummaryDto(appointment.getId(), appointment.getBookingRef(),
                appointment.getAppointmentNumber(), appointment.getStatus(), appointment.getPaymentStatus(),
                session.getId(), session.getSessionDate(), session.getStartTime(), session.getSessionType(),
                session.getDoctor().getFullName(), session.getDoctor().getSpecialisation().getName(),
                session.estimatedTimeFor(appointment.getAppointmentNumber()), session.getStatus());
    }

    private int countPatientsBefore(Appointment appointment, Session session) {
        if (session.getNowServingNumber() >= appointment.getAppointmentNumber()) {
            return 0;
        }
        return (int) appointmentRepository.countBySessionIdAndAppointmentNumberGreaterThanAndAppointmentNumberLessThanAndStatusIn(
                session.getId(), session.getNowServingNumber(), appointment.getAppointmentNumber(),
                java.util.List.of(AppointmentStatus.BOOKED, AppointmentStatus.ARRIVED));
    }
}
