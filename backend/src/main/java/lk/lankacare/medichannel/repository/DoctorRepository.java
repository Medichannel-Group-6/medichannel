package lk.lankacare.medichannel.repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import lk.lankacare.medichannel.entity.Doctor;
import lk.lankacare.medichannel.entity.enums.FeedbackStatus;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.entity.enums.SessionType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DoctorRepository extends JpaRepository<Doctor, Long> {

    Optional<Doctor> findByUserId(Long userId);

    boolean existsBySlmcRegNo(String slmcRegNo);

    boolean existsBySlmcRegNoAndIdNot(String slmcRegNo, Long id);

    boolean existsByUserId(Long userId);

    Optional<Doctor> findByIdAndActiveTrue(Long id);

    @Query(value = """
            SELECT doctor
            FROM Doctor doctor
            JOIN FETCH doctor.specialisation
            WHERE doctor.active = true
              AND (CAST(:name AS String) IS NULL OR
                   LOWER(doctor.fullName) LIKE LOWER(CONCAT('%', CAST(:name AS String), '%')))
              AND (:specialisationId IS NULL OR doctor.specialisation.id = :specialisationId)
              AND ((CAST(:date AS LocalDate) IS NULL AND :type IS NULL) OR EXISTS (
                   SELECT session.id
                   FROM Session session
                   WHERE session.doctor = doctor
                     AND session.status IN :sessionStatuses
                     AND (CAST(:date AS LocalDate) IS NULL OR session.sessionDate = :date)
                     AND (:type IS NULL OR session.sessionType = :type)
              ))
            ORDER BY doctor.fullName ASC
            """,
            countQuery = """
                    SELECT COUNT(doctor)
                    FROM Doctor doctor
                    WHERE doctor.active = true
                      AND (CAST(:name AS String) IS NULL OR
                           LOWER(doctor.fullName) LIKE LOWER(CONCAT('%', CAST(:name AS String), '%')))
                      AND (:specialisationId IS NULL OR doctor.specialisation.id = :specialisationId)
                      AND ((CAST(:date AS LocalDate) IS NULL AND :type IS NULL) OR EXISTS (
                           SELECT session.id
                           FROM Session session
                           WHERE session.doctor = doctor
                             AND session.status IN :sessionStatuses
                             AND (CAST(:date AS LocalDate) IS NULL OR session.sessionDate = :date)
                             AND (:type IS NULL OR session.sessionType = :type)
                      ))
                    """)
    Page<Doctor> searchPublicDoctors(
            @Param("name") String name,
            @Param("specialisationId") Long specialisationId,
            @Param("date") LocalDate date,
            @Param("type") SessionType type,
            @Param("sessionStatuses") Collection<SessionStatus> sessionStatuses,
            Pageable pageable);

    @Query("""
            SELECT feedback.doctor.id AS doctorId,
                   AVG(feedback.rating) AS averageRating,
                   COUNT(feedback.id) AS ratingCount
            FROM Feedback feedback
            WHERE feedback.doctor.id IN :doctorIds
              AND feedback.status = :status
            GROUP BY feedback.doctor.id
            """)
    List<PublicDoctorRating> findApprovedRatingSummaries(
            @Param("doctorIds") Collection<Long> doctorIds,
            @Param("status") FeedbackStatus status);

    @Query("""
            SELECT session.doctor.id AS doctorId,
                   MIN(session.sessionDate) AS nextSessionDate
            FROM Session session
            WHERE session.doctor.id IN :doctorIds
              AND session.status IN :sessionStatuses
              AND ((CAST(:requestedDate AS LocalDate) IS NOT NULL AND session.sessionDate = :requestedDate)
                   OR (CAST(:requestedDate AS LocalDate) IS NULL AND session.sessionDate >= :today))
              AND (:type IS NULL OR session.sessionType = :type)
            GROUP BY session.doctor.id
            """)
    List<PublicDoctorNextSession> findNextSessionDates(
            @Param("doctorIds") Collection<Long> doctorIds,
            @Param("sessionStatuses") Collection<SessionStatus> sessionStatuses,
            @Param("today") LocalDate today,
            @Param("requestedDate") LocalDate requestedDate,
            @Param("type") SessionType type);

    @Query(value = """
            SELECT doctor
            FROM Doctor doctor
            JOIN FETCH doctor.specialisation
            WHERE (:specialisationId IS NULL OR doctor.specialisation.id = :specialisationId)
            ORDER BY doctor.fullName ASC
            """,
            countQuery = """
                    SELECT COUNT(doctor)
                    FROM Doctor doctor
                    WHERE (:specialisationId IS NULL OR doctor.specialisation.id = :specialisationId)
                    """)
    Page<Doctor> searchManagerDoctors(
            @Param("specialisationId") Long specialisationId,
            Pageable pageable);

    interface PublicDoctorRating {
        Long getDoctorId();

        Double getAverageRating();

        long getRatingCount();
    }

    interface PublicDoctorNextSession {
        Long getDoctorId();

        LocalDate getNextSessionDate();
    }
}
