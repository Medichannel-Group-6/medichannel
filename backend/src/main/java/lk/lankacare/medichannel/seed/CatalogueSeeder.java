package lk.lankacare.medichannel.seed;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import lk.lankacare.medichannel.entity.Doctor;
import lk.lankacare.medichannel.entity.Room;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.Specialisation;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;
import lk.lankacare.medichannel.repository.DoctorRepository;
import lk.lankacare.medichannel.repository.RoomRepository;
import lk.lankacare.medichannel.repository.SessionRepository;
import lk.lankacare.medichannel.repository.SpecialisationRepository;

/** Seeds the fictional catalogue and a conflict-free schedule when demo seeding is enabled. */
@Component
@Order(2)
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true")
public class CatalogueSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(CatalogueSeeder.class);

    private static final List<String> SPECIALISATION_NAMES = List.of(
            "Cardiology",
            "Dermatology",
            "ENT",
            "Endocrinology",
            "Gastroenterology",
            "General Medicine",
            "Gynaecology and Obstetrics",
            "Neurology",
            "Oncology",
            "Ophthalmology",
            "Orthopaedics",
            "Paediatrics",
            "Psychiatry",
            "Pulmonology",
            "Urology");

    private static final List<DoctorSeed> DOCTORS = List.of(
            new DoctorSeed("Nadeesha Perera", "perera", 0, "MBBS, MD (Cardiology)", 4500,
                    "Focuses on preventive and general cardiac care."),
            new DoctorSeed("Tharindu Jayasinghe", "jayasinghe", 1, "MBBS, MD (Dermatology)", 3000,
                    "Provides care for common skin conditions."),
            new DoctorSeed("Kavindi Fernando", "fernando", 2, "MBBS, MS (Otolaryngology)", 3500,
                    "Supports patients with ear, nose and throat concerns."),
            new DoctorSeed("Aravinda Senanayake", "senanayake", 3, "MBBS, MD (Endocrinology)", 4000,
                    "Provides care for endocrine and metabolic health."),
            new DoctorSeed("Malini Wijesinghe", "wijesinghe", 4, "MBBS, MD (Gastroenterology)", 4000,
                    "Focuses on digestive health and general gastroenterology."),
            new DoctorSeed("Ruwan Bandara", "bandara", 5, "MBBS, MD (General Medicine)", 2500,
                    "Provides broad-based adult medical care."),
            new DoctorSeed("Anjali Gunasekara", "gunasekara", 6, "MBBS, MS (Obstetrics and Gynaecology)", 3000,
                    "Supports women's health through all life stages."),
            new DoctorSeed("Dilshan Weerasinghe", "weerasinghe", 7, "MBBS, MD (Neurology)", 4000,
                    "Provides assessment and care for neurological conditions."),
            new DoctorSeed("Sashika Amarasinghe", "amarasinghe", 8, "MBBS, MD (Oncology)", 4500,
                    "Coordinates supportive and general oncology care."),
            new DoctorSeed("Priyanka Silva", "silva", 9, "MBBS, MS (Ophthalmology)", 3500,
                    "Focuses on routine eye health and vision care."),
            new DoctorSeed("Chamari Madushanka", "madushanka", 10, "MBBS, MS (Orthopaedics)", 4000,
                    "Provides assessment for bone and joint concerns."),
            new DoctorSeed("Oshadi Rathnayake", "rathnayake", 11, "MBBS, MD (Paediatrics)", 3000,
                    "Provides general medical care for children."),
            new DoctorSeed("Kusal Abeywickrama", "abeywickrama", 12, "MBBS, MD (Psychiatry)", 2500,
                    "Supports mental health and wellbeing."),
            new DoctorSeed("Nimali Karunaratne", "karunaratne", 13, "MBBS, MD (Pulmonology)", 3500,
                    "Focuses on respiratory health and lung conditions."),
            new DoctorSeed("Sajith De Alwis", "dealwis", 14, "MBBS, MS (Urology)", 4000,
                    "Provides general assessment for urological concerns."),
            new DoctorSeed("Harsha Peiris", "peiris", 0, "MBBS, MD (Cardiology)", 4200,
                    "Provides cardiac consultations and preventive guidance."),
            new DoctorSeed("Shenali Herath", "herath", 1, "MBBS, MD (Dermatology)", 2800,
                    "Focuses on practical, patient-centred skin care."),
            new DoctorSeed("Naveen Rajapaksa", "rajapaksa", 2, "MBBS, MS (Otolaryngology)", 3300,
                    "Provides routine ENT assessment and care."),
            new DoctorSeed("Ayesha Thilakaratne", "thilakaratne", 3, "MBBS, MD (Endocrinology)", 3700,
                    "Supports patients managing endocrine conditions."),
            new DoctorSeed("Bhanuka Dissanayake", "dissanayake", 4, "MBBS, MD (Gastroenterology)", 3200,
                    "Provides consultations for digestive health."));

    private static final int ROOM_COUNT = 8;
    private static final int DOCTOR_COUNT = 20;

    private final SeedSupport seedSupport;
    private final SpecialisationRepository specialisationRepository;
    private final RoomRepository roomRepository;
    private final DoctorRepository doctorRepository;
    private final SessionRepository sessionRepository;
    private final Clock clock;

    public CatalogueSeeder(
            SeedSupport seedSupport,
            SpecialisationRepository specialisationRepository,
            RoomRepository roomRepository,
            DoctorRepository doctorRepository,
            SessionRepository sessionRepository,
            Clock clock) {
        this.seedSupport = seedSupport;
        this.specialisationRepository = specialisationRepository;
        this.roomRepository = roomRepository;
        this.doctorRepository = doctorRepository;
        this.sessionRepository = sessionRepository;
        this.clock = clock;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        long existingSpecialisations = specialisationRepository.count();
        if (existingSpecialisations > 0) {
            log.info("Catalogue seeder skipped: specialisations already present={}",
                    existingSpecialisations);
            return;
        }
        if (!seedSupport.defaultPasswordUsable()) {
            log.warn("Catalogue seeder skipped: created specialisations=0 rooms=0 doctors=0 sessions=0; "
                    + "SEED_DEFAULT_PASSWORD is missing or invalid");
            return;
        }

        List<Specialisation> specialisations = createSpecialisations();
        List<Room> rooms = createRooms();
        List<Doctor> doctors = createDoctors(specialisations);
        List<Session> sessions = createSessions(doctors, rooms);

        log.info("Catalogue seeder complete: specialisations={} rooms={} doctors={} sessions={}",
                specialisations.size(), rooms.size(), doctors.size(), sessions.size());
    }

    private List<Specialisation> createSpecialisations() {
        List<Specialisation> specialisations = SPECIALISATION_NAMES.stream()
                .map(name -> new Specialisation(name, null))
                .toList();
        return specialisationRepository.saveAll(specialisations);
    }

    private List<Room> createRooms() {
        List<Room> rooms = new ArrayList<>(ROOM_COUNT);
        for (int room = 101; room <= 104; room++) {
            String code = "R" + room;
            rooms.add(new Room(code, "Room " + code, "Ground floor"));
        }
        for (int room = 201; room <= 204; room++) {
            String code = "R" + room;
            rooms.add(new Room(code, "Room " + code, "First floor"));
        }
        return roomRepository.saveAll(rooms);
    }

    private List<Doctor> createDoctors(List<Specialisation> specialisations) {
        List<Doctor> doctors = new ArrayList<>(DOCTORS.size());
        for (int index = 0; index < DOCTORS.size(); index++) {
            DoctorSeed seed = DOCTORS.get(index);
            String email = "dr." + seed.emailSurname() + "@lankacare.test";
            User user = seedSupport.createUser(email, Role.DOCTOR, seed.fullName())
                    .orElseGet(() -> seedSupport.findUser(email)
                            .orElseThrow(() -> new IllegalStateException(
                                    "An existing seeded doctor account could not be loaded.")));
            if (user.getRole() != Role.DOCTOR) {
                throw new IllegalStateException(
                        "A seeded doctor email is already assigned to a non-doctor account.");
            }

            Specialisation specialisation = specialisations.get(seed.specialisationIndex());
            String slmcRegNo = "DEMO-SLMC-" + String.format(Locale.ROOT, "%04d", index + 1);
            doctors.add(new Doctor(
                    user,
                    seed.fullName(),
                    slmcRegNo,
                    specialisation,
                    seed.qualifications(),
                    java.math.BigDecimal.valueOf(seed.fee()),
                    seed.bio()));
        }
        return doctorRepository.saveAll(doctors);
    }

    private List<Session> createSessions(List<Doctor> doctors, List<Room> rooms) {
        LocalDate today = LocalDate.now(clock);
        LocalTime now = LocalTime.now(clock).withSecond(0).withNano(0);
        List<Session> sessions = new ArrayList<>(38);
        int sequence = 0;

        for (int daysAgo = 7; daysAgo >= 1; daysAgo--) {
            sessions.add(newSession(
                    doctors.get((7 - daysAgo) % DOCTOR_COUNT),
                    rooms.get((7 - daysAgo) % ROOM_COUNT),
                    today.minusDays(daysAgo),
                    LocalTime.of(9, 0),
                    LocalTime.of(10, 30),
                    SessionType.PHYSICAL,
                    SessionStatus.COMPLETED,
                    sequence++,
                    null));
        }

        sessions.add(newSession(
                doctors.get(0),
                rooms.get(0),
                today,
                now.minusHours(1),
                now.plusHours(1),
                SessionType.PHYSICAL,
                SessionStatus.IN_PROGRESS,
                sequence++,
                null));
        sessions.add(newSession(
                doctors.get(1),
                rooms.get(1),
                today,
                now.plusHours(2),
                now.plusHours(3),
                SessionType.PHYSICAL,
                SessionStatus.OPEN,
                sequence++,
                null));
        sessions.add(newSession(
                doctors.get(2),
                null,
                today,
                now.plusHours(4),
                now.plusHours(5),
                SessionType.ONLINE,
                SessionStatus.OPEN,
                sequence++,
                null));

        for (int day = 1; day <= 14; day++) {
            LocalDate sessionDate = today.plusDays(day);
            int morningDoctor = (day + 3) % DOCTOR_COUNT;
            int afternoonDoctor = (morningDoctor + 1) % DOCTOR_COUNT;
            SessionStatus morningStatus = day % 2 == 0
                    ? SessionStatus.SCHEDULED
                    : SessionStatus.OPEN;
            SessionStatus afternoonStatus = day % 2 == 0
                    ? SessionStatus.OPEN
                    : SessionStatus.SCHEDULED;
            SessionType afternoonType = day % 2 == 0
                    ? SessionType.ONLINE
                    : SessionType.PHYSICAL;

            sessions.add(newSession(
                    doctors.get(morningDoctor),
                    rooms.get((day - 1) % ROOM_COUNT),
                    sessionDate,
                    LocalTime.of(9, 0),
                    LocalTime.of(10, 30),
                    SessionType.PHYSICAL,
                    morningStatus,
                    sequence++,
                    null));

            boolean cancelled = day == 14;
            sessions.add(newSession(
                    doctors.get(afternoonDoctor),
                    afternoonType == SessionType.PHYSICAL
                            ? rooms.get((day + 3) % ROOM_COUNT)
                            : null,
                    sessionDate,
                    LocalTime.of(14, 0),
                    LocalTime.of(15, 30),
                    afternoonType,
                    cancelled ? SessionStatus.CANCELLED : afternoonStatus,
                    sequence++,
                    cancelled ? "Staffing change" : null));
        }

        return sessionRepository.saveAll(sessions);
    }

    private static Session newSession(
            Doctor doctor,
            Room room,
            LocalDate date,
            LocalTime start,
            LocalTime end,
            SessionType type,
            SessionStatus status,
            int sequence,
            String cancelReason) {
        Session session = new Session(
                doctor,
                room,
                date,
                start,
                end,
                type,
                10 + sequence % 21,
                10 + sequence % 6,
                doctor.getFee());
        session.setStatus(status);
        if (cancelReason != null) {
            session.setCancelReason(cancelReason);
        }
        return session;
    }

    private record DoctorSeed(
            String fullName,
            String emailSurname,
            int specialisationIndex,
            String qualifications,
            int fee,
            String bio) {
    }
}
