package lk.lankacare.medichannel.websocket;

import static org.assertj.core.api.Assertions.assertThat;

import java.lang.reflect.Type;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.messaging.converter.MappingJackson2MessageConverter;
import org.springframework.messaging.simp.stomp.StompCommand;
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
import lk.lankacare.medichannel.dto.chat.ChatEventDto;
import lk.lankacare.medichannel.dto.chat.ChatSendRequest;
import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.Consultation;
import lk.lankacare.medichannel.entity.Doctor;
import lk.lankacare.medichannel.entity.Patient;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.Specialisation;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.Gender;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.ConsultationRepository;
import lk.lankacare.medichannel.repository.DoctorRepository;
import lk.lankacare.medichannel.repository.PatientRepository;
import lk.lankacare.medichannel.repository.SessionRepository;
import lk.lankacare.medichannel.repository.SpecialisationRepository;
import lk.lankacare.medichannel.repository.UserRepository;
import lk.lankacare.medichannel.security.AuthUser;
import lk.lankacare.medichannel.security.JwtService;
import lk.lankacare.medichannel.support.IntegrationTestBase;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class StompSecurityIT extends IntegrationTestBase {

    @LocalServerPort
    private int port;

    @Value("${app.frontend-url}")
    private String frontendUrl;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private HmacService hmacService;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SpecialisationRepository specialisationRepository;

    @Autowired
    private DoctorRepository doctorRepository;

    @Autowired
    private SessionRepository sessionRepository;

    @Autowired
    private PatientRepository patientRepository;

    @Autowired
    private AppointmentRepository appointmentRepository;

    @Autowired
    private ConsultationRepository consultationRepository;

    @Test
    void enforcesSubscriptionAuthorisationAndEncryptedChatValidation() throws Exception {
        Fixture f = createOnlineConsultationFixture();

        // 1. Guest subscribes to availability OK
        WebSocketStompClient guestClient = createClient();
        CompletableFuture<Throwable> guestAvailErr = new CompletableFuture<>();
        StompSession guestAvailSession = null;
        try {
            guestAvailSession = connect(guestClient, null, guestAvailErr);
            guestAvailSession.subscribe("/topic/sessions/" + f.sessionId() + "/availability", rawHandler());
            assertThat(guestAvailErr.isDone()).isFalse();
        } finally {
            closeQuietly(guestAvailSession, guestClient);
        }

        // 2. Guest subscribes to queue -> ERROR frame
        WebSocketStompClient guestQueueClient = createClient();
        CompletableFuture<Throwable> guestQueueErr = new CompletableFuture<>();
        StompSession guestQueueSession = null;
        try {
            guestQueueSession = connect(guestQueueClient, null, guestQueueErr);
            guestQueueSession.subscribe("/topic/sessions/" + f.sessionId() + "/queue", rawHandler());
            assertThat(guestQueueErr.get(5, TimeUnit.SECONDS)).isNotNull();
        } finally {
            closeQuietly(guestQueueSession, guestQueueClient);
        }

        // 3. Another patient subscribing to this consultation -> ERROR frame
        WebSocketStompClient intruderClient = createClient();
        CompletableFuture<Throwable> intruderErr = new CompletableFuture<>();
        StompSession intruderSession = null;
        try {
            intruderSession = connect(intruderClient, f.otherPatientTicket(), intruderErr);
            intruderSession.subscribe("/topic/consultations/" + f.consultationId(), rawHandler());
            assertThat(intruderErr.get(5, TimeUnit.SECONDS)).isNotNull();
        } finally {
            closeQuietly(intruderSession, intruderClient);
        }

        // 4 & 5. Participant sends 1001 chars -> /user/queue/errors & nothing saved;
        // valid message -> MESSAGE broadcast and ciphertext stored in chat_messages.content_enc
        WebSocketStompClient participantClient = createClient();
        CompletableFuture<Throwable> participantErr = new CompletableFuture<>();
        StompSession participantSession = null;
        BlockingQueue<ChatEventDto> chatEvents = new LinkedBlockingQueue<>();
        BlockingQueue<Map<?, ?>> wsErrors = new LinkedBlockingQueue<>();

        try {
            participantSession = connect(participantClient, f.patientTicket(), participantErr);

            participantSession.subscribe("/topic/consultations/" + f.consultationId(), new StompFrameHandler() {
                @Override
                public Type getPayloadType(StompHeaders headers) {
                    return ChatEventDto.class;
                }

                @Override
                public void handleFrame(StompHeaders headers, Object payload) {
                    ChatEventDto event = (ChatEventDto) payload;
                    if ("MESSAGE".equals(event.type())) {
                        chatEvents.offer(event);
                    }
                }
            });

            participantSession.subscribe("/user/queue/errors", new StompFrameHandler() {
                @Override
                public Type getPayloadType(StompHeaders headers) {
                    return Map.class;
                }

                @Override
                public void handleFrame(StompHeaders headers, Object payload) {
                    wsErrors.offer((Map<?, ?>) payload);
                }
            });

            String tooLong = "a".repeat(1001);
            participantSession.send("/app/consultations/" + f.consultationId() + "/send",
                    new ChatSendRequest(tooLong));

            Map<?, ?> validationError = wsErrors.poll(5, TimeUnit.SECONDS);
            assertThat(validationError).isNotNull();
            assertThat(validationError.get("code")).isEqualTo("VALIDATION_FAILED");

            Integer savedAfterInvalid = jdbcTemplate.queryForObject(
                    "select count(*) from chat_messages where consultation_id = ?",
                    Integer.class, f.consultationId());
            assertThat(savedAfterInvalid).isZero();

            String plaintext = "Hello Doctor, I have a mild fever since yesterday.";
            participantSession.send("/app/consultations/" + f.consultationId() + "/send",
                    new ChatSendRequest(plaintext));

            ChatEventDto delivered = chatEvents.poll(5, TimeUnit.SECONDS);
            assertThat(delivered).isNotNull();
            assertThat(delivered.content()).isEqualTo(plaintext);
            assertThat(delivered.senderRole()).isEqualTo(Role.CUSTOMER);

            String storedCiphertext = jdbcTemplate.queryForObject(
                    "select content_enc from chat_messages where consultation_id = ? limit 1",
                    String.class, f.consultationId());
            assertThat(storedCiphertext).isNotBlank().isNotEqualTo(plaintext);
        } finally {
            closeQuietly(participantSession, participantClient);
        }
    }

    private Fixture createOnlineConsultationFixture() {
        int s = ThreadLocalRandom.current().nextInt(100_000, 999_999);
        return transactionTemplate.execute(status -> {
            User doctorUser = userRepository.save(new User(
                    "wsdoc." + s + "@lankacare.test", hmacService.hashEmail("wsdoc." + s + "@lankacare.test"),
                    "hashed", Role.DOCTOR, "Dr. Online"));
            User patientUser = userRepository.save(new User(
                    "wspat." + s + "@lankacare.test", hmacService.hashEmail("wspat." + s + "@lankacare.test"),
                    "hashed", Role.CUSTOMER, null));
            User otherUser = userRepository.save(new User(
                    "wsoth." + s + "@lankacare.test", hmacService.hashEmail("wsoth." + s + "@lankacare.test"),
                    "hashed", Role.CUSTOMER, null));

            Specialisation spec = specialisationRepository.save(new Specialisation("OnlineSpec " + s, "Desc"));
            Doctor doctor = doctorRepository.save(new Doctor(
                    doctorUser, "Dr. Online", "SLMC-O" + s, spec, "MBBS", new BigDecimal("2000.00"), "Bio"));

            Session session = new Session(doctor, null, LocalDate.now(), LocalTime.of(18, 0), LocalTime.of(20, 0),
                    SessionType.ONLINE, 15, 10, new BigDecimal("2000.00"));
            session.setStatus(SessionStatus.IN_PROGRESS);
            session = sessionRepository.save(session);

            String nic = "1996" + s + "22";
            Patient patient = patientRepository.save(new Patient(
                    patientUser, "Online Patient", nic, hmacService.hashNic(nic),
                    LocalDate.of(1996, 6, 15), Gender.MALE, "0779998887", "Kandy", false));

            Appointment appointment = appointmentRepository.save(new Appointment(
                    session, patient, 1, "MC" + s + "09", "Fever", patientUser));
            Consultation consultation = consultationRepository.save(
                    new Consultation(appointment, doctor, patient, OffsetDateTime.now()));

            String patientTicket = jwtService.createWsTicket(
                    new AuthUser(patientUser.getId(), Role.CUSTOMER, false));
            String otherTicket = jwtService.createWsTicket(
                    new AuthUser(otherUser.getId(), Role.CUSTOMER, false));

            return new Fixture(session.getId(), consultation.getId(), patientTicket, otherTicket);
        });
    }

    private WebSocketStompClient createClient() {
        WebSocketStompClient stompClient = new WebSocketStompClient(new StandardWebSocketClient());
        MappingJackson2MessageConverter converter = new MappingJackson2MessageConverter();
        converter.setObjectMapper(objectMapper);
        stompClient.setMessageConverter(converter);
        return stompClient;
    }

    private StompSession connect(WebSocketStompClient client, String ticket,
                                 CompletableFuture<Throwable> errorFuture) throws Exception {
        WebSocketHttpHeaders handshakeHeaders = new WebSocketHttpHeaders();
        handshakeHeaders.setOrigin(frontendUrl);
        StompHeaders connectHeaders = new StompHeaders();
        if (ticket != null) {
            connectHeaders.add("Authorization", "Bearer " + ticket);
        }
        return client.connectAsync("ws://localhost:" + port + "/ws", handshakeHeaders, connectHeaders,
                new StompSessionHandlerAdapter() {
                    @Override
                    public void handleException(StompSession s, StompCommand cmd, StompHeaders h,
                                                byte[] payload, Throwable ex) {
                        errorFuture.complete(ex);
                    }

                    @Override
                    public void handleTransportError(StompSession s, Throwable ex) {
                        errorFuture.complete(ex);
                    }
                }).get(5, TimeUnit.SECONDS);
    }

    private static StompFrameHandler rawHandler() {
        return new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return byte[].class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
            }
        };
    }

    private static void closeQuietly(StompSession session, WebSocketStompClient client) {
        if (session != null && session.isConnected()) {
            session.disconnect();
        }
        client.stop();
    }

    private record Fixture(Long sessionId, Long consultationId, String patientTicket, String otherPatientTicket) {
    }
}
