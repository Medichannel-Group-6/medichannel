package lk.lankacare.medichannel.seed;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lk.lankacare.medichannel.crypto.HmacService;
import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.Feedback;
import lk.lankacare.medichannel.entity.Patient;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.FeedbackStatus;
import lk.lankacare.medichannel.entity.enums.Gender;
import lk.lankacare.medichannel.entity.enums.PaymentMethod;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.FeedbackRepository;
import lk.lankacare.medichannel.repository.PatientRepository;
import lk.lankacare.medichannel.repository.SessionRepository;
import lk.lankacare.medichannel.repository.UserRepository;

/** Fictional customer, patient, appointment and feedback data for local/demo environments. */
@Component
@Order(3)
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true")
public class AppointmentSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AppointmentSeeder.class);
    private static final List<String> NAMES = List.of(
            "Amaya Perera", "Kasun Silva", "Nethmi Fernando", "Ravindu Jayasinghe",
            "Tharushi Wijesinghe", "Dilan Senanayake", "Sajani Gunawardena", "Mihira Dias",
            "Dinithi Abeysekara", "Isuru de Mel", "Piumi Herath", "Chamath Karunaratne");
    private static final Random RANDOM = new Random(63017);

    private final AppointmentRepository appointmentRepository;
    private final PatientRepository patientRepository;
    private final SessionRepository sessionRepository;
    private final UserRepository userRepository;
    private final FeedbackRepository feedbackRepository;
    private final SeedSupport seedSupport;
    private final HmacService hmacService;
    private final Clock clock;

    public AppointmentSeeder(AppointmentRepository appointmentRepository, PatientRepository patientRepository,
                             SessionRepository sessionRepository, UserRepository userRepository,
                             FeedbackRepository feedbackRepository, SeedSupport seedSupport,
                             HmacService hmacService, Clock clock) {
        this.appointmentRepository = appointmentRepository;
        this.patientRepository = patientRepository;
        this.sessionRepository = sessionRepository;
        this.userRepository = userRepository;
        this.feedbackRepository = feedbackRepository;
        this.seedSupport = seedSupport;
        this.hmacService = hmacService;
        this.clock = clock;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (appointmentRepository.count() > 0) {
            return;
        }
        if (!seedSupport.defaultPasswordUsable()) {
            log.warn("Appointment seeder skipped: SEED_DEFAULT_PASSWORD is missing or invalid");
            return;
        }

        List<Session> sessions = sessionRepository.findAll();
        if (sessions.isEmpty()) {
            log.warn("Appointment seeder skipped: no catalogue sessions are available");
            return;
        }
        User manager = seedSupport.findUser("manager1@lankacare.test")
                .filter(user -> user.getRole() == Role.MANAGER).orElse(null);
        if (manager == null) {
            log.warn("Appointment seeder skipped: manager account is unavailable");
            return;
        }

        List<Patient> patients = createPatients();
        List<Patient> walkIns = createWalkIns();
        LocalDate today = LocalDate.now(clock);
        List<Appointment> seededAppointments = new ArrayList<>();

        Session past = first(sessions, session -> session.getSessionDate().isBefore(today)
                && session.getStatus() == SessionStatus.COMPLETED);
        if (past != null) {
            add(seededAppointments, past, patients.get(0), manager, AppointmentStatus.COMPLETED, true);
            add(seededAppointments, past, patients.get(1), manager, AppointmentStatus.NO_SHOW, false);
            add(seededAppointments, past, patients.get(2), manager, AppointmentStatus.CANCELLED, false);
        }

        Session inProgress = first(sessions, session -> session.getSessionDate().equals(today)
                && session.getStatus() == SessionStatus.IN_PROGRESS
                && session.getSessionType() == SessionType.PHYSICAL);
        if (inProgress != null) {
            add(seededAppointments, inProgress, patients.get(3), manager, AppointmentStatus.COMPLETED, true);
            add(seededAppointments, inProgress, patients.get(4), manager, AppointmentStatus.IN_CONSULTATION, true);
            add(seededAppointments, inProgress, patients.get(5), manager, AppointmentStatus.ARRIVED, true);
            add(seededAppointments, inProgress, patients.get(6), manager, AppointmentStatus.ARRIVED, false);
            add(seededAppointments, inProgress, patients.get(7), manager, AppointmentStatus.BOOKED, false);
            add(seededAppointments, inProgress, patients.get(8), manager, AppointmentStatus.BOOKED, false);
            add(seededAppointments, inProgress, walkIns.get(0), manager, AppointmentStatus.BOOKED, false);
        }

        Session cancelled = first(sessions, session -> session.getStatus() == SessionStatus.CANCELLED);
        if (cancelled != null) {
            add(seededAppointments, cancelled, patients.get(9), manager, AppointmentStatus.CANCELLED, false);
        }

        Session upcomingPhysical = first(sessions, session -> !session.getSessionDate().isBefore(today)
                && session.getStatus() == SessionStatus.OPEN && session.getSessionType() == SessionType.PHYSICAL);
        Session upcomingOnline = first(sessions, session -> !session.getSessionDate().isBefore(today)
                && session.getStatus() == SessionStatus.OPEN && session.getSessionType() == SessionType.ONLINE);
        if (upcomingPhysical != null) {
            add(seededAppointments, upcomingPhysical, patients.get(0), manager, AppointmentStatus.BOOKED, false);
        }
        if (upcomingOnline != null) {
            add(seededAppointments, upcomingOnline, patients.get(0), manager, AppointmentStatus.BOOKED, false);
        }

        List<Session> openSessions = sessions.stream()
                .filter(session -> session.getStatus() == SessionStatus.OPEN
                        && !session.getSessionDate().isBefore(today))
                .toList();
        int patientIndex = 10;
        for (Session session : openSessions) {
            while (patientIndex < patients.size() && session.getLastIssuedNumber() < session.getMaxPatients()) {
                Patient patient = patients.get(patientIndex++);
                add(seededAppointments, session, patient, manager, AppointmentStatus.BOOKED, false);
            }
        }
        if (walkIns.size() > 1) {
            Session physicalToday = first(sessions, session -> session.getSessionDate().equals(today)
                    && session.getStatus() == SessionStatus.OPEN && session.getSessionType() == SessionType.PHYSICAL);
            if (physicalToday != null) {
                add(seededAppointments, physicalToday, walkIns.get(1), manager, AppointmentStatus.BOOKED, false);
            }
        }

        addFeedback(seededAppointments);
        log.info("Appointment seeder: {} patients, {} walk-ins, {} appointments and {} feedback entries",
                patients.size(), walkIns.size(), seededAppointments.size(), feedbackRepository.count());
    }

    private List<Patient> createPatients() {
        List<Patient> result = new ArrayList<>();
        for (int i = 0; i < NAMES.size(); i++) {
            int patientNumber = i + 1;
            String email = "patient" + (i + 1) + "@example.test";
            User user = seedSupport.findUser(email).orElseGet(() ->
                    seedSupport.createUser(email, Role.CUSTOMER, null).orElseThrow());
            Patient patient = patientRepository.findByUserId(user.getId()).orElseGet(() ->
                    createPatient(user, NAMES.get(patientNumber - 1), false));
            result.add(patient);
        }
        return result;
    }

    private List<Patient> createWalkIns() {
        List<Patient> result = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            int walkInNumber = i + 1;
            String nic = nextNic(i == 0);
            String hash = hmacService.hashNic(nic);
            Patient patient = patientRepository.findByNicHash(hash).orElseGet(() ->
                    patientRepository.save(new Patient(null, "Walk-in Patient " + walkInNumber, nic, hash,
                            LocalDate.of(1988 + walkInNumber - 1, 4, 12),
                            walkInNumber == 1 ? Gender.FEMALE : Gender.MALE,
                            "07123456" + String.format("%02d", walkInNumber + 9), "Colombo, Sri Lanka", true)));
            result.add(patient);
        }
        return result;
    }

    private Patient createPatient(User user, String name, boolean walkIn) {
        String nic = nextNic(RANDOM.nextBoolean());
        String phone = "07" + String.format("%08d", RANDOM.nextInt(100_000_000));
        LocalDate dob = LocalDate.of(1970 + RANDOM.nextInt(34), 1 + RANDOM.nextInt(12), 1 + RANDOM.nextInt(27));
        Gender gender = Gender.values()[RANDOM.nextInt(Gender.values().length)];
        return patientRepository.save(new Patient(user, name, nic, hmacService.hashNic(nic), dob, gender,
                phone, "Colombo " + (1 + RANDOM.nextInt(15)) + ", Sri Lanka", walkIn));
    }

    private String nextNic(boolean oldFormat) {
        String nic;
        do {
            if (oldFormat) {
                nic = String.format("%09d", RANDOM.nextInt(1_000_000_000)) + "V";
            } else {
                nic = String.format("%012d", RANDOM.nextLong(1_000_000_000_000L));
            }
        } while (patientRepository.existsByNicHash(hmacService.hashNic(nic)));
        return nic;
    }

    private void add(List<Appointment> appointments, Session session, Patient patient, User manager,
                     AppointmentStatus status, boolean paid) {
        if (session.getLastIssuedNumber() >= session.getMaxPatients()) {
            return;
        }
        int number = session.issueNextNumber();
        String reference = bookingReference();
        Appointment appointment = new Appointment(session, patient, number, reference,
                "Routine follow-up", manager);
        appointment.setStatus(status);
        if (paid) {
            appointment.markPaid(number % 2 == 0 ? PaymentMethod.CARD : PaymentMethod.CASH,
                    session.getFee(), OffsetDateTime.now(clock));
        }
        appointments.add(appointmentRepository.save(appointment));
    }

    private String bookingReference() {
        String alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
        String ref;
        do {
            StringBuilder value = new StringBuilder("MC");
            for (int i = 0; i < 8; i++) {
                value.append(alphabet.charAt(RANDOM.nextInt(alphabet.length())));
            }
            ref = value.toString();
        } while (appointmentRepository.existsByBookingRef(ref));
        return ref;
    }

    private void addFeedback(List<Appointment> appointments) {
        List<Appointment> completed = appointments.stream()
                .filter(appointment -> appointment.getStatus() == AppointmentStatus.COMPLETED)
                .limit(3).toList();
        FeedbackStatus[] statuses = {FeedbackStatus.APPROVED, FeedbackStatus.PENDING, FeedbackStatus.HIDDEN};
        for (int i = 0; i < completed.size(); i++) {
            Appointment appointment = completed.get(i);
            Feedback feedback = new Feedback(appointment, appointment.getPatient(),
                    appointment.getSession().getDoctor(), 4 + (i % 2),
                    i == 0 ? "Clear explanation and kind care." : "A positive experience.");
            feedback.setStatus(statuses[i]);
            feedbackRepository.save(feedback);
        }
    }

    private static Session first(List<Session> sessions, java.util.function.Predicate<Session> predicate) {
        return sessions.stream().filter(predicate).findFirst().orElse(null);
    }
}
