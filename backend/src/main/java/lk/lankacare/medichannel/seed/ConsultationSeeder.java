package lk.lankacare.medichannel.seed;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lk.lankacare.medichannel.common.util.TimeUtil;
import lk.lankacare.medichannel.crypto.HmacService;
import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.ChatMessage;
import lk.lankacare.medichannel.entity.Consultation;
import lk.lankacare.medichannel.entity.Notification;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.NotificationType;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.entity.enums.SessionType;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.ChatMessageRepository;
import lk.lankacare.medichannel.repository.ConsultationRepository;
import lk.lankacare.medichannel.repository.NotificationRepository;
import lk.lankacare.medichannel.repository.UserRepository;

/**
 * Seeds fictional consultations, online chat threads, and sample notifications when
 * SEED_ENABLED=true. Idempotent: skips when consultations already exist.
 */
@Component
@Order(4)
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true")
public class ConsultationSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(ConsultationSeeder.class);

    private static final String[][] SAMPLE_NOTES = {
            {
                    "Mild seasonal allergic rhinitis",
                    "Avoid dust, stay hydrated, and rest in a well-ventilated room.",
                    "Cetirizine 10 mg nightly for 5 days\nNormal saline nasal spray twice daily"
            },
            {
                    "Uncomplicated viral upper respiratory tract infection",
                    "Drink warm fluids, take adequate rest, and monitor temperature twice daily.",
                    "Paracetamol 500 mg every 6 hours if fever exceeds 38 C (max 4 doses/day)"
            },
            {
                    "Mild tension-type headache",
                    "Take regular screen breaks, stay hydrated, and maintain consistent sleep hours.",
                    "Paracetamol 500 mg as needed after meals for up to 3 days"
            }
    };

    private static final String[] SAMPLE_CHAT = {
            "Good afternoon. I have reviewed your appointment note. How long have the symptoms lasted?",
            "Hello Doctor, it started about two days ago with mild sneezing and a stuffy nose.",
            "Have you had any high fever, shortness of breath, or known medication allergies?",
            "No fever or breathing trouble, and no known drug allergies.",
            "That sounds consistent with mild seasonal allergic rhinitis. I will add a short antihistamine course to your summary.",
            "Thank you very much, Doctor. I will follow the advice."
    };

    private final AppointmentRepository appointmentRepository;
    private final ConsultationRepository consultationRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final HmacService hmacService;
    private final Clock clock;

    public ConsultationSeeder(AppointmentRepository appointmentRepository,
                              ConsultationRepository consultationRepository,
                              ChatMessageRepository chatMessageRepository,
                              NotificationRepository notificationRepository,
                              UserRepository userRepository,
                              HmacService hmacService,
                              Clock clock) {
        this.appointmentRepository = appointmentRepository;
        this.consultationRepository = consultationRepository;
        this.chatMessageRepository = chatMessageRepository;
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
        this.hmacService = hmacService;
        this.clock = clock;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (consultationRepository.count() > 0) {
            log.info("Consultation seeder: skipped (consultations already present)");
            return;
        }

        OffsetDateTime now = ZonedDateTime.now(clock).withZoneSameInstant(TimeUtil.COLOMBO).toOffsetDateTime();
        List<Appointment> appointments = appointmentRepository.findAll();

        int consultationCount = 0;
        int chatCount = 0;
        int noteIndex = 0;

        for (Appointment appointment : appointments) {
            if (appointment.getStatus() != AppointmentStatus.COMPLETED
                    && appointment.getStatus() != AppointmentStatus.IN_CONSULTATION) {
                continue;
            }
            if (consultationRepository.findByAppointmentId(appointment.getId()).isPresent()) {
                continue;
            }

            OffsetDateTime startedAt = appointment.getCalledAt() != null
                    ? appointment.getCalledAt()
                    : now.minusMinutes(20);
            Consultation consultation = new Consultation(
                    appointment,
                    appointment.getSession().getDoctor(),
                    appointment.getPatient(),
                    startedAt);

            if (appointment.getStatus() == AppointmentStatus.COMPLETED) {
                String[] note = SAMPLE_NOTES[noteIndex++ % SAMPLE_NOTES.length];
                consultation.setDiagnosis(note[0]);
                consultation.setAdvice(note[1]);
                consultation.setPrescription(note[2]);
                OffsetDateTime endedAt = appointment.getCompletedAt() != null
                        ? appointment.getCompletedAt()
                        : startedAt.plusMinutes(12);
                consultation.end(endedAt);
            }

            consultation = consultationRepository.save(consultation);
            consultationCount++;

            if (appointment.getStatus() == AppointmentStatus.COMPLETED
                    && appointment.getSession().getSessionType() == SessionType.ONLINE
                    && appointment.getPatient().getUser() != null) {
                User doctorUser = appointment.getSession().getDoctor().getUser();
                User patientUser = appointment.getPatient().getUser();
                for (int i = 0; i < SAMPLE_CHAT.length; i++) {
                    boolean doctorTurn = (i % 2 == 0);
                    User sender = doctorTurn ? doctorUser : patientUser;
                    Role senderRole = doctorTurn ? Role.DOCTOR : Role.CUSTOMER;
                    chatMessageRepository.save(new ChatMessage(
                            consultation, sender, senderRole, SAMPLE_CHAT[i], startedAt.plusMinutes(i + 1L)));
                    chatCount++;
                }
            }
        }

        int notificationCount = seedSampleNotifications(appointments);
        log.info("Consultation seeder: {} consultations, {} chat messages, {} notifications created",
                consultationCount, chatCount, notificationCount);
    }

    private int seedSampleNotifications(List<Appointment> appointments) {
        if (notificationRepository.count() > 0) {
            return 0;
        }
        User patient1 = userRepository.findByEmailHash(hmacService.hashEmail("patient1@example.test"))
                .orElse(null);
        if (patient1 == null) {
            return 0;
        }

        Appointment sampleAppointment = appointments.stream()
                .filter(a -> a.getPatient().getUser() != null
                        && a.getPatient().getUser().getId().equals(patient1.getId()))
                .findFirst()
                .orElse(null);
        Long sessionId = sampleAppointment != null ? sampleAppointment.getSession().getId() : null;
        Long appointmentId = sampleAppointment != null ? sampleAppointment.getId() : null;

        List<Notification> notifications = List.of(
                createNotification(patient1, NotificationType.THREE_AWAY, "Your turn is close",
                        "3 patients before you. Please be near your consultation room.",
                        sessionId, appointmentId, true),
                createNotification(patient1, NotificationType.CALLED, "It's your turn",
                        "Your doctor is ready for your appointment. Please proceed to the room.",
                        sessionId, appointmentId, true),
                createNotification(patient1, NotificationType.SESSION_DELAYED, "Session running late",
                        "Your session is running 15 minutes late. Please check your updated estimated time.",
                        sessionId, appointmentId, false),
                createNotification(patient1, NotificationType.SESSION_CANCELLED, "Session cancelled",
                        "A scheduled session was cancelled by the hospital. Your appointment was cancelled.",
                        sessionId, appointmentId, true),
                createNotification(patient1, NotificationType.CONSULTATION_STARTED, "Consultation started",
                        "Your doctor has started your online consultation. Join now.",
                        sessionId, appointmentId, false)
        );
        notificationRepository.saveAll(notifications);
        return notifications.size();
    }

    private static Notification createNotification(User user, NotificationType type, String title,
                                                   String message, Long sessionId, Long appointmentId,
                                                   boolean read) {
        Notification notification = new Notification(user, type, title, message, sessionId, appointmentId);
        notification.setRead(read);
        return notification;
    }
}
