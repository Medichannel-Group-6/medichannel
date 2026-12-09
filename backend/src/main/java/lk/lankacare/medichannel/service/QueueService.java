package lk.lankacare.medichannel.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;
import java.util.List;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.common.exception.ForbiddenException;
import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.common.util.TimeUtil;
import lk.lankacare.medichannel.dto.queue.DoctorPatientRowDto;
import lk.lankacare.medichannel.dto.queue.QueueActionResultDto;
import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.Consultation;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;
import lk.lankacare.medichannel.event.ConsultationEndedEvent;
import lk.lankacare.medichannel.event.ConsultationStartedEvent;
import lk.lankacare.medichannel.event.QueueAdvancedEvent;
import lk.lankacare.medichannel.event.SessionStatusChangedEvent;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.ConsultationRepository;
import lk.lankacare.medichannel.repository.SessionRepository;
import lk.lankacare.medichannel.security.AuthUser;

/**
 * Doctor session and patient queue workflow (BR-08, BR-09).
 * Every action verifies that the logged-in doctor owns the session before making changes.
 */
@Service
public class QueueService {

    private static final List<AppointmentStatus> WAITING_STATUSES =
            List.of(AppointmentStatus.BOOKED, AppointmentStatus.ARRIVED);

    private final SessionRepository sessionRepository;
    private final AppointmentRepository appointmentRepository;
    private final ConsultationRepository consultationRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;

    public QueueService(SessionRepository sessionRepository,
                        AppointmentRepository appointmentRepository,
                        ConsultationRepository consultationRepository,
                        ApplicationEventPublisher eventPublisher,
                        Clock clock) {
        this.sessionRepository = sessionRepository;
        this.appointmentRepository = appointmentRepository;
        this.consultationRepository = consultationRepository;
        this.eventPublisher = eventPublisher;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<DoctorPatientRowDto> patients(AuthUser doctor, Long sessionId) {
        Session session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new NotFoundException("Session not found."));
        verifyOwnership(session, doctor);

        return appointmentRepository.findBySessionIdOrderByAppointmentNumber(sessionId).stream()
                .map(appointment -> toRow(session, appointment))
                .toList();
    }

    @Transactional
    public QueueActionResultDto start(AuthUser doctor, Long sessionId) {
        Session session = lockOwnedSession(sessionId, doctor);
        if (session.getStatus() != SessionStatus.OPEN) {
            throw new ConflictException(ErrorCode.INVALID_STATUS_TRANSITION,
                    "Only an open session can be started.");
        }
        LocalDate today = nowColombo().toLocalDate();
        if (!session.getSessionDate().equals(today)) {
            throw new ConflictException(ErrorCode.CONFLICT,
                    "A session can only be started on its scheduled date.");
        }

        session.setStatus(SessionStatus.IN_PROGRESS);
        eventPublisher.publishEvent(new SessionStatusChangedEvent(session.getId(), session.getStatus().name()));
        return new QueueActionResultDto(session.getId(), session.getNowServingNumber(), null);
    }

    @Transactional
    public QueueActionResultDto callNext(AuthUser doctor, Long sessionId) {
        Session session = lockOwnedSession(sessionId, doctor);
        requireInProgressAndIdle(session);

        AppointmentStatus waitingStatus = session.getSessionType() == SessionType.PHYSICAL
                ? AppointmentStatus.ARRIVED
                : AppointmentStatus.BOOKED;

        Appointment next = appointmentRepository
                .findFirstBySessionIdAndStatusOrderByAppointmentNumberAsc(sessionId, waitingStatus)
                .orElseThrow(() -> new NotFoundException("No patients waiting"));

        return beginConsultation(session, next);
    }

    @Transactional
    public QueueActionResultDto startAppointment(AuthUser doctor, Long appointmentId) {
        Appointment appointment = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new NotFoundException("Appointment not found."));
        Session session = lockOwnedSession(appointment.getSession().getId(), doctor);
        requireInProgressAndIdle(session);

        return beginConsultation(session, appointment);
    }

    @Transactional
    public QueueActionResultDto complete(AuthUser doctor, Long appointmentId) {
        Appointment appointment = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new NotFoundException("Appointment not found."));
        Session session = lockOwnedSession(appointment.getSession().getId(), doctor);

        OffsetDateTime now = nowColombo().toOffsetDateTime();
        appointment.changeStatus(AppointmentStatus.COMPLETED, now);

        consultationRepository.findByAppointmentId(appointment.getId()).ifPresent(consultation -> {
            if (consultation.isOpen()) {
                consultation.end(now);
                eventPublisher.publishEvent(new ConsultationEndedEvent(consultation.getId()));
            }
        });

        eventPublisher.publishEvent(new QueueAdvancedEvent(session.getId(), session.getNowServingNumber(), null));
        return new QueueActionResultDto(session.getId(), session.getNowServingNumber(), null);
    }

    @Transactional
    public QueueActionResultDto noShow(AuthUser doctor, Long appointmentId) {
        Appointment appointment = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new NotFoundException("Appointment not found."));
        Session session = lockOwnedSession(appointment.getSession().getId(), doctor);

        OffsetDateTime now = nowColombo().toOffsetDateTime();
        appointment.changeStatus(AppointmentStatus.NO_SHOW, now);

        eventPublisher.publishEvent(new QueueAdvancedEvent(session.getId(), session.getNowServingNumber(), null));
        return new QueueActionResultDto(session.getId(), session.getNowServingNumber(), null);
    }

    @Transactional
    public QueueActionResultDto end(AuthUser doctor, Long sessionId) {
        Session session = lockOwnedSession(sessionId, doctor);
        if (session.getStatus() != SessionStatus.IN_PROGRESS) {
            throw new ConflictException(ErrorCode.INVALID_STATUS_TRANSITION,
                    "Only an in-progress session can be ended.");
        }
        if (appointmentRepository.existsBySessionIdAndStatus(sessionId, AppointmentStatus.IN_CONSULTATION)) {
            throw new ConflictException(ErrorCode.CONFLICT,
                    "Finish the current patient before ending the session.");
        }

        OffsetDateTime now = nowColombo().toOffsetDateTime();
        List<Appointment> remaining = appointmentRepository
                .findBySessionIdAndStatusInOrderByAppointmentNumber(sessionId, WAITING_STATUSES);
        for (Appointment appointment : remaining) {
            appointment.changeStatus(AppointmentStatus.NO_SHOW, now);
        }

        session.setStatus(SessionStatus.COMPLETED);
        eventPublisher.publishEvent(new SessionStatusChangedEvent(session.getId(), session.getStatus().name()));
        return new QueueActionResultDto(session.getId(), session.getNowServingNumber(), null);
    }

    private Session lockOwnedSession(Long sessionId, AuthUser doctor) {
        Session session = sessionRepository.findByIdForUpdate(sessionId)
                .orElseThrow(() -> new NotFoundException("Session not found."));
        verifyOwnership(session, doctor);
        return session;
    }

    private void verifyOwnership(Session session, AuthUser doctor) {
        if (doctor == null || !session.getDoctor().getUser().getId().equals(doctor.id())) {
            throw new ForbiddenException();
        }
    }

    private void requireInProgressAndIdle(Session session) {
        if (session.getStatus() != SessionStatus.IN_PROGRESS) {
            throw new ConflictException(ErrorCode.INVALID_STATUS_TRANSITION,
                    "Session must be in progress before calling a patient.");
        }
        if (appointmentRepository.existsBySessionIdAndStatus(session.getId(), AppointmentStatus.IN_CONSULTATION)) {
            throw new ConflictException(ErrorCode.CONFLICT, "Finish the current patient first.");
        }
    }

    private QueueActionResultDto beginConsultation(Session session, Appointment appointment) {
        OffsetDateTime now = nowColombo().toOffsetDateTime();
        appointment.changeStatus(AppointmentStatus.IN_CONSULTATION, now);
        session.setNowServingNumber(appointment.getAppointmentNumber());

        Consultation consultation = consultationRepository.save(
                new Consultation(appointment, session.getDoctor(), appointment.getPatient(), now));

        eventPublisher.publishEvent(new QueueAdvancedEvent(
                session.getId(), session.getNowServingNumber(), appointment.getId()));
        eventPublisher.publishEvent(new ConsultationStartedEvent(consultation.getId(), appointment.getId()));

        return new QueueActionResultDto(session.getId(), session.getNowServingNumber(), appointment.getId());
    }

    private DoctorPatientRowDto toRow(Session session, Appointment appointment) {
        Long consultationId = null;
        if (appointment.getStatus() == AppointmentStatus.IN_CONSULTATION
                || appointment.getStatus() == AppointmentStatus.COMPLETED) {
            consultationId = consultationRepository.findByAppointmentId(appointment.getId())
                    .map(Consultation::getId)
                    .orElse(null);
        }

        boolean checkedIn = appointment.getArrivedAt() != null
                || appointment.getStatus() == AppointmentStatus.ARRIVED;

        return new DoctorPatientRowDto(
                appointment.getId(),
                appointment.getAppointmentNumber(),
                appointment.getPatient().getFullName(),
                session.getSessionType(),
                appointment.getStatus(),
                checkedIn,
                appointment.getPaymentStatus(),
                appointment.getReason(),
                session.estimatedTimeFor(appointment.getAppointmentNumber()).toOffsetDateTime(),
                consultationId);
    }

    private ZonedDateTime nowColombo() {
        return ZonedDateTime.now(clock).withZoneSameInstant(TimeUtil.COLOMBO);
    }
}
