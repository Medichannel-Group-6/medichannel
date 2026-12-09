package lk.lankacare.medichannel.session;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import lk.lankacare.medichannel.common.exception.ApiException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.crypto.HmacService;
import lk.lankacare.medichannel.dto.session.CancelRequest;
import lk.lankacare.medichannel.dto.session.ManagerSessionDto;
import lk.lankacare.medichannel.dto.session.SessionRequest;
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
import lk.lankacare.medichannel.entity.enums.SessionType;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.DoctorRepository;
import lk.lankacare.medichannel.repository.PatientRepository;
import lk.lankacare.medichannel.repository.RoomRepository;
import lk.lankacare.medichannel.repository.SessionRepository;
import lk.lankacare.medichannel.repository.SpecialisationRepository;
import lk.lankacare.medichannel.repository.UserRepository;
import lk.lankacare.medichannel.service.SessionService;
import lk.lankacare.medichannel.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;

@Transactional
class SessionServiceIT extends IntegrationTestBase {

    @Autowired
    private SessionService sessionService;

    @Autowired
    private SessionRepository sessionRepository;

    @Autowired
    private AppointmentRepository appointmentRepository;

    @Autowired
    private DoctorRepository doctorRepository;

    @Autowired
    private SpecialisationRepository specialisationRepository;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private PatientRepository patientRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private HmacService hmacService;

    @Autowired
    private Clock clock;

    @Test
    void physicalSessionWithoutRoomReturnsBadRequest() {
        Fixture fixture = createFixture();

        assertApiError(
                () -> sessionService.create(request(
                        fixture.doctor().getId(), null, futureDate(), 9, 10, SessionType.PHYSICAL, 10)),
                HttpStatus.BAD_REQUEST,
                ErrorCode.BAD_REQUEST);
    }

    @Test
    void onlineSessionWithRoomReturnsBadRequest() {
        Fixture fixture = createFixture();

        assertApiError(
                () -> sessionService.create(request(
                        fixture.doctor().getId(), fixture.room().getId(), futureDate(),
                        9, 10, SessionType.ONLINE, 10)),
                HttpStatus.BAD_REQUEST,
                ErrorCode.BAD_REQUEST);
    }

    @Test
    void overlappingDoctorScheduleReturnsDoctorOverlapConflict() {
        Fixture fixture = createFixture();
        LocalDate date = futureDate();
        sessionService.create(request(
                fixture.doctor().getId(), fixture.room().getId(), date,
                9, 10, SessionType.PHYSICAL, 10));
        Room otherRoom = createRoom();

        assertApiError(
                () -> sessionService.create(request(
                        fixture.doctor().getId(), otherRoom.getId(), date,
                        9, 10, SessionType.PHYSICAL, 10)),
                HttpStatus.CONFLICT,
                ErrorCode.DOCTOR_OVERLAP);
    }

    @Test
    void overlappingRoomScheduleReturnsRoomOverlapConflict() {
        Fixture fixture = createFixture();
        Doctor otherDoctor = createDoctor(fixture.specialisation());
        LocalDate date = futureDate();
        sessionService.create(request(
                fixture.doctor().getId(), fixture.room().getId(), date,
                9, 10, SessionType.PHYSICAL, 10));

        assertApiError(
                () -> sessionService.create(request(
                        otherDoctor.getId(), fixture.room().getId(), date,
                        9, 10, SessionType.PHYSICAL, 10)),
                HttpStatus.CONFLICT,
                ErrorCode.ROOM_OVERLAP);
    }

    @Test
    void cancelledSessionDoesNotBlockReplacement() {
        Fixture fixture = createFixture();
        LocalDate date = futureDate();
        ManagerSessionDto cancelled = sessionService.create(request(
                fixture.doctor().getId(), fixture.room().getId(), date,
                9, 10, SessionType.PHYSICAL, 10));

        sessionService.cancel(cancelled.id(), new CancelRequest("test cancellation"));

        ManagerSessionDto replacement = sessionService.create(request(
                fixture.doctor().getId(), fixture.room().getId(), date,
                9, 10, SessionType.PHYSICAL, 10));

        assertThat(replacement.id()).isNotEqualTo(cancelled.id());
    }

    @Test
    void sessionsThatTouchAtTheBoundaryAreAllowed() {
        Fixture fixture = createFixture();
        LocalDate date = futureDate();

        ManagerSessionDto first = sessionService.create(request(
                fixture.doctor().getId(), fixture.room().getId(), date,
                9, 10, SessionType.PHYSICAL, 10));
        ManagerSessionDto second = sessionService.create(request(
                fixture.doctor().getId(), fixture.room().getId(), date,
                10, 11, SessionType.PHYSICAL, 10));

        assertThat(first.id()).isNotEqualTo(second.id());
    }

    @Test
    void reducingMaximumBelowIssuedNumbersReturnsConflict() {
        Fixture fixture = createFixture();
        LocalDate date = futureDate();
        ManagerSessionDto created = sessionService.create(request(
                fixture.doctor().getId(), fixture.room().getId(), date,
                9, 10, SessionType.PHYSICAL, 10));
        Session session = sessionRepository.findById(created.id()).orElseThrow();
        session.setLastIssuedNumber(2);
        sessionRepository.saveAndFlush(session);

        assertApiError(
                () -> sessionService.update(created.id(), request(
                        fixture.doctor().getId(), fixture.room().getId(), date,
                        9, 10, SessionType.PHYSICAL, 1)),
                HttpStatus.CONFLICT,
                ErrorCode.MAX_BELOW_ISSUED);
    }

    @Test
    void cancellingSessionCancelsBookedAppointmentsAndKeepsRows() {
        Fixture fixture = createFixture();
        ManagerSessionDto created = sessionService.create(request(
                fixture.doctor().getId(), fixture.room().getId(), futureDate(),
                9, 10, SessionType.PHYSICAL, 10));
        Session session = sessionRepository.findById(created.id()).orElseThrow();
        session.setLastIssuedNumber(2);
        sessionRepository.saveAndFlush(session);
        User bookedBy = createUser(Role.MANAGER);
        List<Long> appointmentIds = new ArrayList<>();

        for (int number = 1; number <= 2; number++) {
            String suffix = uniqueSuffix();
            String nic = "TEST-" + suffix;
            Patient patient = patientRepository.saveAndFlush(new Patient(
                    null,
                    "Test Patient",
                    nic,
                    hmacService.hashNic(nic),
                    LocalDate.of(1990, 1, 1),
                    Gender.OTHER,
                    "0700000000",
                    "Test address",
                    true));
            Appointment appointment = appointmentRepository.saveAndFlush(new Appointment(
                    session, patient, number, suffix.substring(0, 12), "test reason", bookedBy));
            appointmentIds.add(appointment.getId());
        }

        var result = sessionService.cancel(created.id(), new CancelRequest("test cancellation"));

        assertThat(result.cancelledAppointments()).isEqualTo(2);
        assertThat(appointmentRepository.findAllById(appointmentIds))
                .hasSize(2)
                .allSatisfy(appointment -> assertThat(appointment.getStatus())
                        .isEqualTo(AppointmentStatus.CANCELLED));
        assertThat(sessionRepository.findById(created.id()).orElseThrow().getStatus().name())
                .isEqualTo("CANCELLED");
    }

    private Fixture createFixture() {
        String suffix = uniqueSuffix();
        Specialisation specialisation = specialisationRepository.saveAndFlush(
                new Specialisation("Test speciality " + suffix.substring(0, 8), "Test description"));
        Doctor doctor = createDoctor(specialisation);
        return new Fixture(doctor, specialisation, createRoom());
    }

    private Doctor createDoctor(Specialisation specialisation) {
        String suffix = uniqueSuffix();
        User user = createUser(Role.DOCTOR);
        return doctorRepository.saveAndFlush(new Doctor(
                user,
                "Test Doctor " + suffix.substring(0, 8),
                "SL" + suffix.substring(0, 12),
                specialisation,
                "MBBS",
                new BigDecimal("2500.00"),
                null));
    }

    private User createUser(Role role) {
        String email = "test." + uniqueSuffix() + "@example.test";
        return userRepository.saveAndFlush(new User(
                email,
                hmacService.hashEmail(email),
                "test-password-hash",
                role,
                "Test " + role.name()));
    }

    private Room createRoom() {
        String suffix = uniqueSuffix();
        return roomRepository.saveAndFlush(new Room(
                "T" + suffix.substring(0, 8),
                "Test room",
                "Ground"));
    }

    private LocalDate futureDate() {
        return LocalDate.now(clock).plusDays(5);
    }

    private static SessionRequest request(
            Long doctorId,
            Long roomId,
            LocalDate date,
            int startHour,
            int endHour,
            SessionType type,
            int maxPatients) {
        return new SessionRequest(
                doctorId,
                roomId,
                date,
                LocalTime.of(startHour, 0),
                LocalTime.of(endHour, 0),
                type,
                maxPatients,
                10,
                null);
    }

    private static void assertApiError(
            Runnable operation,
            HttpStatus status,
            ErrorCode code) {
        Throwable thrown = catchThrowable(operation::run);
        assertThat(thrown).isInstanceOf(ApiException.class);
        ApiException apiException = (ApiException) thrown;
        assertThat(apiException.getStatus()).isEqualTo(status);
        assertThat(apiException.getCode()).isEqualTo(code);
    }

    private static String uniqueSuffix() {
        return UUID.randomUUID().toString().replace("-", "");
    }

    private record Fixture(Doctor doctor, Specialisation specialisation, Room room) {
    }
}
