package lk.lankacare.medichannel.websocket;

import static org.assertj.core.api.Assertions.assertThat;

import java.lang.reflect.Type;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.messaging.converter.MappingJackson2MessageConverter;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;

import com.fasterxml.jackson.databind.ObjectMapper;

import lk.lankacare.medichannel.crypto.HmacService;
import lk.lankacare.medichannel.dto.realtime.AvailabilityMessage;
import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.Doctor;
import lk.lankacare.medichannel.entity.Patient;
import lk.lankacare.medichannel.entity.Room;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.Specialisation;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.Gender;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;
import lk.lankacare.medichannel.event.AppointmentBookedEvent;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.DoctorRepository;
import lk.lankacare.medichannel.repository.PatientRepository;
import lk.lankacare.medichannel.repository.RoomRepository;
import lk.lankacare.medichannel.repository.SessionRepository;
import lk.lankacare.medichannel.repository.SpecialisationRepository;
import lk.lankacare.medichannel.repository.UserRepository;
import lk.lankacare.medichannel.support.IntegrationTestBase;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class LiveBroadcasterIT extends IntegrationTestBase {

    @LocalServerPort
    private int port;

    @Value("${app.frontend-url}")
    private String frontendUrl;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @Autowired
    private ApplicationEventPublisher eventPublisher;

    @Autowired
    private HmacService hmacService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SpecialisationRepository specialisationRepository;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private DoctorRepository doctorRepository;

    @Autowired
    private SessionRepository sessionRepository;

    @Autowired
    private PatientRepository patientRepository;

    @Autowired
    private AppointmentRepository appointmentRepository;

    @Test
    void committedBookingBroadcastsDecreasedNumbersLeftAfterCommit() throws Exception {
        Fixture fixture = createFixture();
        int initialNumbersLeft = 10;

        WebSocketStompClient stompClient = new WebSocketStompClient(new StandardWebSocketClient());
        MappingJackson2MessageConverter converter = new MappingJackson2MessageConverter();
        converter.setObjectMapper(objectMapper);
        stompClient.setMessageConverter(converter);

        BlockingQueue<AvailabilityMessage> received = new LinkedBlockingQueue<>();
        StompSession stompSession = null;

        try {
            WebSocketHttpHeaders handshakeHeaders = new WebSocketHttpHeaders();
            handshakeHeaders.setOrigin(frontendUrl);

            stompSession = stompClient.connectAsync(
                    "ws://localhost:" + port + "/ws",
                    handshakeHeaders,
                    new StompSessionHandlerAdapter() {
                    }).get(5, TimeUnit.SECONDS);

            stompSession.subscribe("/topic/sessions/" + fixture.sessionId() + "/availability",
                    new StompFrameHandler() {
                        @Override
                        public Type getPayloadType(StompHeaders headers) {
                            return AvailabilityMessage.class;
                        }

                        @Override
                        public void handleFrame(StompHeaders headers, Object payload) {
                            received.offer((AvailabilityMessage) payload);
                        }
                    });

            // A rolled-back booking must not broadcast anything to subscribers.
            transactionTemplate.executeWithoutResult(status -> {
                Session locked = sessionRepository.findByIdForUpdate(fixture.sessionId()).orElseThrow();
                Patient patient = patientRepository.findById(fixture.patientId()).orElseThrow();
                User bookedBy = userRepository.findById(fixture.patientUserId()).orElseThrow();
                int number = locked.issueNextNumber();
                Appointment appointment = appointmentRepository.save(new Appointment(
                        locked, patient, number, randomRef(), "Check-up", bookedBy));
                eventPublisher.publishEvent(new AppointmentBookedEvent(appointment.getId(), locked.getId()));
                status.setRollbackOnly();
            });
            assertThat(received.poll(500, TimeUnit.MILLISECONDS)).isNull();

            // A committed booking publishes AFTER_COMMIT and reduces numbersLeft by 1.
            transactionTemplate.executeWithoutResult(status -> {
                Session locked = sessionRepository.findByIdForUpdate(fixture.sessionId()).orElseThrow();
                Patient patient = patientRepository.findById(fixture.patientId()).orElseThrow();
                User bookedBy = userRepository.findById(fixture.patientUserId()).orElseThrow();
                int number = locked.issueNextNumber();
                Appointment appointment = appointmentRepository.save(new Appointment(
                        locked, patient, number, randomRef(), "Follow-up", bookedBy));
                eventPublisher.publishEvent(new AppointmentBookedEvent(appointment.getId(), locked.getId()));
            });

            AvailabilityMessage message = received.poll(5, TimeUnit.SECONDS);
            assertThat(message).isNotNull();
            assertThat(message.sessionId()).isEqualTo(fixture.sessionId());
            assertThat(message.numbersLeft()).isEqualTo(initialNumbersLeft - 1);
            assertThat(message.activeCount()).isEqualTo(1L);
            assertThat(message.lastIssuedNumber()).isEqualTo(1);
            assertThat(message.maxPatients()).isEqualTo(initialNumbersLeft);
            assertThat(message.status()).isEqualTo(SessionStatus.OPEN);
        } finally {
            if (stompSession != null && stompSession.isConnected()) {
                stompSession.disconnect();
            }
            stompClient.stop();
        }
    }

    private Fixture createFixture() {
        int suffix = ThreadLocalRandom.current().nextInt(100_000, 999_999);
        return transactionTemplate.execute(status -> {
            String docEmail = "doc." + suffix + "@lankacare.test";
            User docUser = userRepository.save(new User(
                    docEmail, hmacService.hashEmail(docEmail), "hashed-password", Role.DOCTOR, "Dr. Live Test"));

            Specialisation spec = specialisationRepository.save(
                    new Specialisation("Spec " + suffix, "Test specialisation"));
            Room room = roomRepository.save(
                    new Room("R" + suffix, "Room " + suffix, "Floor 1"));
            Doctor doctor = doctorRepository.save(new Doctor(
                    docUser, "Dr. Live Test", "SLMC" + suffix, spec, "MBBS",
                    new BigDecimal("2500.00"), "Bio"));

            Session session = new Session(
                    doctor, room, LocalDate.now().plusDays(1),
                    LocalTime.of(9, 0), LocalTime.of(12, 0),
                    SessionType.PHYSICAL, 10, 15, new BigDecimal("2500.00"));
            session.setStatus(SessionStatus.OPEN);
            session = sessionRepository.save(session);

            String patEmail = "pat." + suffix + "@lankacare.test";
            User patUser = userRepository.save(new User(
                    patEmail, hmacService.hashEmail(patEmail), "hashed-password", Role.CUSTOMER, null));
            String nic = "1995" + suffix + "12";
            Patient patient = patientRepository.save(new Patient(
                    patUser, "Amaya Test", nic, hmacService.hashNic(nic),
                    LocalDate.of(1995, 5, 10), Gender.FEMALE, "0771234567", "Colombo", false));

            return new Fixture(session.getId(), patient.getId(), patUser.getId());
        });
    }

    private static String randomRef() {
        return "MC" + ThreadLocalRandom.current().nextInt(10_000_000, 99_999_999);
    }

    private record Fixture(Long sessionId, Long patientId, Long patientUserId) {
    }
}
