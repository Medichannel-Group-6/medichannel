package lk.lankacare.medichannel.queue;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.util.ReflectionTestUtils;

import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ForbiddenException;
import lk.lankacare.medichannel.common.util.TimeUtil;
import lk.lankacare.medichannel.dto.queue.QueueActionResultDto;
import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.Consultation;
import lk.lankacare.medichannel.entity.Doctor;
import lk.lankacare.medichannel.entity.Patient;
import lk.lankacare.medichannel.entity.Room;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.Specialisation;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.Gender;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;
import lk.lankacare.medichannel.event.ConsultationStartedEvent;
import lk.lankacare.medichannel.event.QueueAdvancedEvent;
import lk.lankacare.medichannel.event.SessionStatusChangedEvent;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.ConsultationRepository;
import lk.lankacare.medichannel.repository.SessionRepository;
import lk.lankacare.medichannel.security.AuthUser;
import lk.lankacare.medichannel.service.QueueService;

@ExtendWith(MockitoExtension.class)
class QueueServiceTest {

    @Mock
    private SessionRepository sessionRepository;

    @Mock
    private AppointmentRepository appointmentRepository;

    @Mock
    private ConsultationRepository consultationRepository;

    @Mock
    private ApplicationEventPublisher eventPublisher;

    private QueueService queueService;
    private Clock fixedClock;

    @BeforeEach
    void setUp() {
        fixedClock = Clock.fixed(Instant.parse("2026-12-05T04:00:00Z"), TimeUtil.COLOMBO);
        queueService = new QueueService(
                sessionRepository, appointmentRepository, consultationRepository, eventPublisher, fixedClock);
    }

    @Test
    void callNextSkipsNonArrivedPhysicalPatientsAndOpensConsultation() {
        User doctorUser = userWithId(10L, Role.DOCTOR);
        Session session = physicalSession(100L, doctorUser, SessionStatus.IN_PROGRESS);
        Patient arrivedPatient = patientWithId(20L, userWithId(200L, Role.CUSTOMER));

        Appointment arrivedAppointment = new Appointment(
                session, arrivedPatient, 2, "MC00000002", "Follow-up", arrivedPatient.getUser());
        ReflectionTestUtils.setField(arrivedAppointment, "id", 502L);
        arrivedAppointment.changeStatus(AppointmentStatus.ARRIVED, OffsetDateTime.now(fixedClock));

        when(sessionRepository.findByIdForUpdate(100L)).thenReturn(Optional.of(session));
        when(appointmentRepository.existsBySessionIdAndStatus(100L, AppointmentStatus.IN_CONSULTATION))
                .thenReturn(false);
        when(appointmentRepository.findFirstBySessionIdAndStatusOrderByAppointmentNumberAsc(
                100L, AppointmentStatus.ARRIVED))
                .thenReturn(Optional.of(arrivedAppointment));
        when(consultationRepository.save(any(Consultation.class))).thenAnswer(inv -> {
            Consultation saved = inv.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", 901L);
            return saved;
        });

        QueueActionResultDto result = queueService.callNext(new AuthUser(10L, Role.DOCTOR, false), 100L);

        assertThat(result.nowServing()).isEqualTo(2);
        assertThat(result.calledAppointmentId()).isEqualTo(502L);
        assertThat(arrivedAppointment.getStatus()).isEqualTo(AppointmentStatus.IN_CONSULTATION);
        verify(appointmentRepository).findFirstBySessionIdAndStatusOrderByAppointmentNumberAsc(
                100L, AppointmentStatus.ARRIVED);
        verify(eventPublisher).publishEvent(new QueueAdvancedEvent(100L, 2, 502L));
        verify(eventPublisher).publishEvent(new ConsultationStartedEvent(901L, 502L));
    }

    @Test
    void endSessionMarksWaitingPatientsNoShowAndCompletesSession() {
        User doctorUser = userWithId(10L, Role.DOCTOR);
        Session session = physicalSession(101L, doctorUser, SessionStatus.IN_PROGRESS);
        Patient p1 = patientWithId(21L, userWithId(201L, Role.CUSTOMER));
        Patient p2 = patientWithId(22L, userWithId(202L, Role.CUSTOMER));

        Appointment booked = new Appointment(session, p1, 3, "MC00000003", null, p1.getUser());
        Appointment arrived = new Appointment(session, p2, 4, "MC00000004", null, p2.getUser());
        arrived.changeStatus(AppointmentStatus.ARRIVED, OffsetDateTime.now(fixedClock));

        when(sessionRepository.findByIdForUpdate(101L)).thenReturn(Optional.of(session));
        when(appointmentRepository.existsBySessionIdAndStatus(101L, AppointmentStatus.IN_CONSULTATION))
                .thenReturn(false);
        when(appointmentRepository.findBySessionIdAndStatusInOrderByAppointmentNumber(
                101L, List.of(AppointmentStatus.BOOKED, AppointmentStatus.ARRIVED)))
                .thenReturn(List.of(booked, arrived));

        queueService.end(new AuthUser(10L, Role.DOCTOR, false), 101L);

        assertThat(booked.getStatus()).isEqualTo(AppointmentStatus.NO_SHOW);
        assertThat(arrived.getStatus()).isEqualTo(AppointmentStatus.NO_SHOW);
        assertThat(session.getStatus()).isEqualTo(SessionStatus.COMPLETED);
        verify(eventPublisher).publishEvent(new SessionStatusChangedEvent(101L, "COMPLETED"));
    }

    @Test
    void doctorOfAnotherSessionGetsForbiddenException() {
        User ownerDoctor = userWithId(10L, Role.DOCTOR);
        Session session = physicalSession(102L, ownerDoctor, SessionStatus.IN_PROGRESS);
        when(sessionRepository.findByIdForUpdate(102L)).thenReturn(Optional.of(session));

        AuthUser otherDoctor = new AuthUser(99L, Role.DOCTOR, false);

        assertThatThrownBy(() -> queueService.callNext(otherDoctor, 102L))
                .isInstanceOf(ForbiddenException.class);
    }

    @Test
    void callNextThrowsConflictWhenPatientAlreadyInConsultation() {
        User ownerDoctor = userWithId(10L, Role.DOCTOR);
        Session session = physicalSession(103L, ownerDoctor, SessionStatus.IN_PROGRESS);
        when(sessionRepository.findByIdForUpdate(103L)).thenReturn(Optional.of(session));
        when(appointmentRepository.existsBySessionIdAndStatus(103L, AppointmentStatus.IN_CONSULTATION))
                .thenReturn(true);

        assertThatThrownBy(() -> queueService.callNext(new AuthUser(10L, Role.DOCTOR, false), 103L))
                .isInstanceOf(ConflictException.class);
    }

    private static User userWithId(Long id, Role role) {
        User user = new User("user" + id + "@lankacare.test", "hash-" + id, "pw", role, "User " + id);
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    private static Patient patientWithId(Long id, User user) {
        Patient patient = new Patient(user, "Patient " + id, "19950000000" + id, "nichash-" + id,
                LocalDate.of(1995, 1, 1), Gender.FEMALE, "0771234567", "Colombo", false);
        ReflectionTestUtils.setField(patient, "id", id);
        return patient;
    }

    private static Session physicalSession(Long id, User doctorUser, SessionStatus status) {
        Specialisation spec = new Specialisation("Cardiology", "Heart");
        Room room = new Room("R104", "Room 104", "1F");
        Doctor doctor = new Doctor(doctorUser, "Dr. Perera", "SLMC1001", spec, "MBBS",
                new BigDecimal("2500.00"), "Bio");
        Session session = new Session(doctor, room, LocalDate.of(2026, 12, 5),
                LocalTime.of(9, 0), LocalTime.of(12, 0),
                SessionType.PHYSICAL, 20, 10, new BigDecimal("2500.00"));
        session.setStatus(status);
        ReflectionTestUtils.setField(session, "id", id);
        return session;
    }
}
