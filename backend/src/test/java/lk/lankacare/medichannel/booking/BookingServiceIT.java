package lk.lankacare.medichannel.booking;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestConstructor;

import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.common.util.TimeUtil;
import lk.lankacare.medichannel.crypto.HmacService;
import lk.lankacare.medichannel.entity.Appointment;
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
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.DoctorRepository;
import lk.lankacare.medichannel.repository.FeedbackRepository;
import lk.lankacare.medichannel.repository.PatientRepository;
import lk.lankacare.medichannel.repository.RoomRepository;
import lk.lankacare.medichannel.repository.SessionRepository;
import lk.lankacare.medichannel.repository.SpecialisationRepository;
import lk.lankacare.medichannel.repository.UserRepository;
import lk.lankacare.medichannel.service.BookingService;
import lk.lankacare.medichannel.support.IntegrationTestBase;

@Import(BookingServiceIT.FixedClockConfig.class)
@TestConstructor(autowireMode = TestConstructor.AutowireMode.ALL)
class BookingServiceIT extends IntegrationTestBase {

    private static final Instant FIXED_NOW = Instant.parse("2026-12-01T02:30:00Z");
    private static final ZoneId COLOMBO = TimeUtil.COLOMBO;

    private final BookingService bookingService;
    private final AppointmentRepository appointmentRepository;
    private final PatientRepository patientRepository;
    private final SessionRepository sessionRepository;
    private final DoctorRepository doctorRepository;
    private final SpecialisationRepository specialisationRepository;
    private final RoomRepository roomRepository;
    private final UserRepository userRepository;
    private final FeedbackRepository feedbackRepository;
    private final HmacService hmacService;
    private final List<User> users = new ArrayList<>();
    private final List<Patient> patients = new ArrayList<>();
    private Session session;

    BookingServiceIT(BookingService bookingService, AppointmentRepository appointmentRepository,
                     PatientRepository patientRepository, SessionRepository sessionRepository,
                     DoctorRepository doctorRepository, SpecialisationRepository specialisationRepository,
                     RoomRepository roomRepository, UserRepository userRepository,
                     FeedbackRepository feedbackRepository, HmacService hmacService) {
        this.bookingService = bookingService;
        this.appointmentRepository = appointmentRepository;
        this.patientRepository = patientRepository;
        this.sessionRepository = sessionRepository;
        this.doctorRepository = doctorRepository;
        this.specialisationRepository = specialisationRepository;
        this.roomRepository = roomRepository;
        this.userRepository = userRepository;
        this.feedbackRepository = feedbackRepository;
        this.hmacService = hmacService;
    }

    @BeforeEach
    void setUp() {
        cleanDatabase();
        Room room = roomRepository.saveAndFlush(new Room("T" + System.nanoTime() % 100000,
                "Test Room", "1"));
        Specialisation specialisation = specialisationRepository.saveAndFlush(
                new Specialisation("Test " + System.nanoTime(), "Test clinic"));
        User doctorUser = createUser("doctor", Role.DOCTOR);
        Doctor doctor = doctorRepository.saveAndFlush(new Doctor(doctorUser, "Dr Test", "SL" + System.nanoTime(),
                specialisation, "MBBS", new BigDecimal("2500.00"), null));
        session = new Session(doctor, room, LocalDate.now(fixedClock()), LocalTime.of(12, 0),
                LocalTime.of(18, 0), SessionType.PHYSICAL, 10, 10, new BigDecimal("2500.00"));
        session.setStatus(SessionStatus.OPEN);
        session = sessionRepository.saveAndFlush(session);
        for (int i = 0; i < 10; i++) {
            User user = createUser("patient" + i, Role.CUSTOMER);
            String nic = String.format("%012d", 100000000000L + i);
            patients.add(patientRepository.saveAndFlush(new Patient(user, "Patient " + i, nic,
                    hmacService.hashNic(nic), LocalDate.of(1990, 1, 1), Gender.OTHER,
                    "0712345678", "Colombo, Sri Lanka", false)));
        }
    }

    @AfterEach
    void cleanUp() {
        cleanDatabase();
        users.clear();
        patients.clear();
    }

    @Test
    void concurrentBookingsForTheLastNumberHaveOneWinner() throws Exception {
        session.setMaxPatients(1);
        sessionRepository.saveAndFlush(session);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService executor = Executors.newFixedThreadPool(2);
        try {
            Future<ErrorCode> first = executor.submit(() -> tryBook(patients.get(0), ready, start));
            Future<ErrorCode> second = executor.submit(() -> tryBook(patients.get(1), ready, start));
            ready.await();
            start.countDown();
            List<ErrorCode> results = java.util.Arrays.asList(first.get(), second.get());
            assertEquals(1, Collections.frequency(results, null));
            assertEquals(1, Collections.frequency(results, ErrorCode.SESSION_FULL));
            assertEquals(1, sessionRepository.findById(session.getId()).orElseThrow().getLastIssuedNumber());
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void tenConcurrentBookingsReceiveDistinctNumbersFromOneToTen() throws Exception {
        CountDownLatch ready = new CountDownLatch(10);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService executor = Executors.newFixedThreadPool(10);
        try {
            List<Future<Appointment>> futures = new ArrayList<>();
            for (int i = 0; i < 10; i++) {
                Patient patient = patients.get(i);
                futures.add(executor.submit(() -> {
                    ready.countDown();
                    start.await();
                    return bookingService.book(patient, session.getId(), "Routine follow-up",
                            patient.getUser().getId(), false);
                }));
            }
            ready.await();
            start.countDown();
            List<Integer> numbers = new ArrayList<>();
            for (Future<Appointment> future : futures) {
                numbers.add(future.get().getAppointmentNumber());
            }
            Collections.sort(numbers);
            assertEquals(List.of(1, 2, 3, 4, 5, 6, 7, 8, 9, 10), numbers);
            assertEquals(10, sessionRepository.findById(session.getId()).orElseThrow().getLastIssuedNumber());
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void cancelledNumberIsNotReused() {
        Appointment first = book(patients.get(0));
        Appointment second = book(patients.get(1));
        second = appointmentRepository.findDetailById(second.getId()).orElseThrow();
        second.changeStatus(AppointmentStatus.CANCELLED, java.time.OffsetDateTime.now(fixedClock()));
        appointmentRepository.saveAndFlush(second);

        Appointment third = book(patients.get(2));

        assertEquals(1, first.getAppointmentNumber());
        assertEquals(2, second.getAppointmentNumber());
        assertEquals(3, third.getAppointmentNumber());
    }

    @Test
    void rejectsDuplicateUntilOriginalAppointmentIsCancelled() {
        Appointment first = appointmentRepository.findDetailById(book(patients.get(0)).getId()).orElseThrow();
        ConflictException duplicate = assertThrows(ConflictException.class, () -> book(patients.get(0)));
        assertEquals(ErrorCode.DUPLICATE_BOOKING, duplicate.getCode());

        first.changeStatus(AppointmentStatus.CANCELLED, java.time.OffsetDateTime.now(fixedClock()));
        appointmentRepository.saveAndFlush(first);
        assertEquals(2, book(patients.get(0)).getAppointmentNumber());
    }

    @Test
    void enforcesSessionOpenAndBookingCutoffsForBothTypes() {
        session.setStartTime(LocalTime.of(9, 0));
        session.setEndTime(LocalTime.of(17, 0));
        sessionRepository.saveAndFlush(session);
        ConflictException physicalCutoff = assertThrows(ConflictException.class, () -> book(patients.get(0)));
        assertEquals(ErrorCode.BOOKING_CLOSED, physicalCutoff.getCode());

        session.setStartTime(LocalTime.of(9, 1));
        sessionRepository.saveAndFlush(session);
        assertNotNull(book(patients.get(0)));

        Session online = new Session(session.getDoctor(), null, LocalDate.now(fixedClock()),
                LocalTime.of(8, 30), LocalTime.of(12, 0), SessionType.ONLINE,
                10, 10, new BigDecimal("2500.00"));
        online.setStatus(SessionStatus.OPEN);
        online = sessionRepository.saveAndFlush(online);
        Session finalOnline = online;
        ConflictException onlineCutoff = assertThrows(ConflictException.class,
                () -> bookingService.book(patients.get(1), finalOnline.getId(), "Routine follow-up",
                        patients.get(1).getUser().getId(), false));
        assertEquals(ErrorCode.BOOKING_CLOSED, onlineCutoff.getCode());

        session.setStatus(SessionStatus.SCHEDULED);
        session.setStartTime(LocalTime.of(12, 0));
        sessionRepository.saveAndFlush(session);
        ConflictException notOpen = assertThrows(ConflictException.class, () -> book(patients.get(2)));
        assertEquals(ErrorCode.SESSION_NOT_OPEN, notOpen.getCode());
    }

    @Test
    void estimatesNumberThreeWithCurrentDelay() {
        session.setStartTime(LocalTime.of(12, 0));
        session.setDelayMinutes(15);
        assertEquals(LocalTime.of(12, 35), session.estimatedTimeFor(3).toLocalTime());
    }

    private Appointment book(Patient patient) {
        return bookingService.book(patient, session.getId(), "Routine follow-up", patient.getUser().getId(), false);
    }

    private ErrorCode tryBook(Patient patient, CountDownLatch ready, CountDownLatch start) throws Exception {
        ready.countDown();
        start.await();
        try {
            book(patient);
            return null;
        } catch (ConflictException exception) {
            return exception.getCode();
        }
    }

    private User createUser(String localPart, Role role) {
        String email = localPart + System.nanoTime() + "@example.test";
        String emailHash = hmacService.hashEmail(email);
        User user = userRepository.saveAndFlush(new User(email, emailHash, "test-password-hash", role, localPart));
        users.add(user);
        return user;
    }

    private Clock fixedClock() {
        return Clock.fixed(FIXED_NOW, COLOMBO);
    }

    private void cleanDatabase() {
        feedbackRepository.deleteAll();
        appointmentRepository.deleteAll();
        sessionRepository.deleteAll();
        patientRepository.deleteAll();
        doctorRepository.deleteAll();
        specialisationRepository.deleteAll();
        roomRepository.deleteAll();
        userRepository.deleteAll();
    }

    @TestConfiguration
    static class FixedClockConfig {

        @Bean
        @Primary
        Clock fixedClockBean() {
            return Clock.fixed(FIXED_NOW, COLOMBO);
        }
    }
}
