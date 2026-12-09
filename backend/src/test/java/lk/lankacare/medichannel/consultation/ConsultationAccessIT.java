package lk.lankacare.medichannel.consultation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.concurrent.ThreadLocalRandom;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;

import lk.lankacare.medichannel.crypto.HmacService;
import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.Consultation;
import lk.lankacare.medichannel.entity.Doctor;
import lk.lankacare.medichannel.entity.Patient;
import lk.lankacare.medichannel.entity.Room;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.Specialisation;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.AuditAction;
import lk.lankacare.medichannel.entity.enums.Gender;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.AuditLogRepository;
import lk.lankacare.medichannel.repository.ConsultationRepository;
import lk.lankacare.medichannel.repository.DoctorRepository;
import lk.lankacare.medichannel.repository.PatientRepository;
import lk.lankacare.medichannel.repository.RoomRepository;
import lk.lankacare.medichannel.repository.SessionRepository;
import lk.lankacare.medichannel.repository.SpecialisationRepository;
import lk.lankacare.medichannel.repository.UserRepository;
import lk.lankacare.medichannel.security.JwtService;
import lk.lankacare.medichannel.support.IntegrationTestBase;

@AutoConfigureMockMvc
class ConsultationAccessIT extends IntegrationTestBase {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private HmacService hmacService;

    @Autowired
    private TransactionTemplate transactionTemplate;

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

    @Autowired
    private ConsultationRepository consultationRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Test
    void enforcesParticipantPrivacyAuditsReadsAndRejectsNotesAfterEnd() throws Exception {
        Fixture f = createFixture();

        // Owner patient -> 200 and CONSULTATION_OPENED audit row written
        mvc.perform(get("/api/consultations/{id}", f.consultationId())
                        .header("Authorization", "Bearer " + f.patientToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(f.consultationId()))
                .andExpect(jsonPath("$.diagnosis").value("Seasonal rhinitis"));

        var audits = auditLogRepository.search(AuditAction.CONSULTATION_OPENED, null, null, PageRequest.of(0, 20));
        assertThat(audits.getContent())
                .anyMatch(row -> f.consultationId().equals(row.getTargetId())
                        && f.patientUserId().equals(row.getActorUserId()));

        // Treating doctor -> 200
        mvc.perform(get("/api/consultations/{id}", f.consultationId())
                        .header("Authorization", "Bearer " + f.doctorToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(f.consultationId()));

        // Another patient -> 403
        mvc.perform(get("/api/consultations/{id}", f.consultationId())
                        .header("Authorization", "Bearer " + f.otherPatientToken()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        // MANAGER -> 403
        mvc.perform(get("/api/consultations/{id}", f.consultationId())
                        .header("Authorization", "Bearer " + f.managerToken()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        // ADMIN -> 403
        mvc.perform(get("/api/consultations/{id}", f.consultationId())
                        .header("Authorization", "Bearer " + f.adminToken()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        // End consultation, then attempt to update notes -> 409 CONSULTATION_CLOSED
        transactionTemplate.executeWithoutResult(status -> {
            Consultation c = consultationRepository.findById(f.consultationId()).orElseThrow();
            c.end(OffsetDateTime.now());
        });

        mvc.perform(put("/api/doctor/consultations/{id}/notes", f.consultationId())
                        .header("Authorization", "Bearer " + f.doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"diagnosis":"Updated","advice":"Rest","prescription":"None"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONSULTATION_CLOSED"));
    }

    private Fixture createFixture() {
        int s = ThreadLocalRandom.current().nextInt(100_000, 999_999);
        return transactionTemplate.execute(status -> {
            User doctorUser = saveUser("doc." + s + "@lankacare.test", Role.DOCTOR, "Dr. Privacy");
            User patientUser = saveUser("pat." + s + "@lankacare.test", Role.CUSTOMER, null);
            User otherPatientUser = saveUser("other." + s + "@lankacare.test", Role.CUSTOMER, null);
            User managerUser = saveUser("mgr." + s + "@lankacare.test", Role.MANAGER, "Manager");
            User adminUser = saveUser("adm." + s + "@lankacare.test", Role.ADMIN, "Admin");

            Specialisation spec = specialisationRepository.save(new Specialisation("Cardio " + s, "Desc"));
            Room room = roomRepository.save(new Room("C" + s, "Room " + s, "2F"));
            Doctor doctor = doctorRepository.save(new Doctor(
                    doctorUser, "Dr. Privacy", "SLMC-P" + s, spec, "MBBS", new BigDecimal("2500.00"), "Bio"));

            Session session = new Session(doctor, room, LocalDate.now(), LocalTime.of(9, 0), LocalTime.of(12, 0),
                    SessionType.PHYSICAL, 20, 15, new BigDecimal("2500.00"));
            session.setStatus(SessionStatus.IN_PROGRESS);
            session = sessionRepository.save(session);

            String nic = "1994" + s + "11";
            Patient patient = patientRepository.save(new Patient(
                    patientUser, "Patient One", nic, hmacService.hashNic(nic),
                    LocalDate.of(1994, 4, 10), Gender.FEMALE, "0771112223", "Colombo", false));

            Appointment appointment = appointmentRepository.save(new Appointment(
                    session, patient, 1, "MC" + s + "01", "Mild cough", patientUser));

            Consultation consultation = new Consultation(appointment, doctor, patient, OffsetDateTime.now());
            consultation.setDiagnosis("Seasonal rhinitis");
            consultation = consultationRepository.save(consultation);

            return new Fixture(
                    consultation.getId(),
                    patientUser.getId(),
                    jwtService.createAccessToken(patientUser).token(),
                    jwtService.createAccessToken(doctorUser).token(),
                    jwtService.createAccessToken(otherPatientUser).token(),
                    jwtService.createAccessToken(managerUser).token(),
                    jwtService.createAccessToken(adminUser).token());
        });
    }

    private User saveUser(String email, Role role, String displayName) {
        return userRepository.save(new User(email, hmacService.hashEmail(email), "hashed", role, displayName));
    }

    private record Fixture(
            Long consultationId,
            Long patientUserId,
            String patientToken,
            String doctorToken,
            String otherPatientToken,
            String managerToken,
            String adminToken) {
    }
}
