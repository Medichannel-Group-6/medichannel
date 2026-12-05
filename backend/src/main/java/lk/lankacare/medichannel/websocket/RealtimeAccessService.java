package lk.lankacare.medichannel.websocket;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.lankacare.medichannel.entity.Consultation;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.ConsultationRepository;
import lk.lankacare.medichannel.repository.PatientRepository;
import lk.lankacare.medichannel.repository.SessionRepository;
import lk.lankacare.medichannel.security.AuthUser;

/**
 * Server-side authorisation checks for STOMP subscriptions and messages.
 * Read-only transactions keep lazy JPA associations safely initialised under open-in-view=false.
 */
@Service
public class RealtimeAccessService {

    private final SessionRepository sessionRepository;
    private final AppointmentRepository appointmentRepository;
    private final ConsultationRepository consultationRepository;
    private final PatientRepository patientRepository;

    public RealtimeAccessService(SessionRepository sessionRepository,
                                 AppointmentRepository appointmentRepository,
                                 ConsultationRepository consultationRepository,
                                 PatientRepository patientRepository) {
        this.sessionRepository = sessionRepository;
        this.appointmentRepository = appointmentRepository;
        this.consultationRepository = consultationRepository;
        this.patientRepository = patientRepository;
    }

    /**
     * Queue topic access: MANAGER, the session's own DOCTOR, or a CUSTOMER with a non-cancelled
     * appointment in the session.
     */
    @Transactional(readOnly = true)
    public boolean canSubscribeQueue(AuthUser user, Long sessionId) {
        if (user == null || sessionId == null) {
            return false;
        }
        if (user.role() == Role.MANAGER) {
            return true;
        }
        if (user.role() == Role.DOCTOR) {
            return sessionRepository.findById(sessionId)
                    .map(Session::getDoctor)
                    .map(doctor -> doctor.getUser().getId().equals(user.id()))
                    .orElse(false);
        }
        if (user.role() == Role.CUSTOMER) {
            return patientRepository.findByUserId(user.id())
                    .map(patient -> appointmentRepository.existsBySessionIdAndPatientIdAndStatusNot(
                            sessionId, patient.getId(), AppointmentStatus.CANCELLED))
                    .orElse(false);
        }
        return false;
    }

    /**
     * Consultation topic/send access: strictly the treating doctor or the appointment's patient.
     * MANAGER and ADMIN are never allowed.
     */
    @Transactional(readOnly = true)
    public boolean isConsultationParticipant(AuthUser user, Long consultationId) {
        if (user == null || consultationId == null) {
            return false;
        }
        if (user.role() != Role.DOCTOR && user.role() != Role.CUSTOMER) {
            return false;
        }
        Consultation consultation = consultationRepository.findById(consultationId).orElse(null);
        if (consultation == null) {
            return false;
        }
        if (user.role() == Role.DOCTOR) {
            return consultation.getDoctor().getUser().getId().equals(user.id());
        }
        User patientUser = consultation.getPatient().getUser();
        return patientUser != null && patientUser.getId().equals(user.id());
    }
}
