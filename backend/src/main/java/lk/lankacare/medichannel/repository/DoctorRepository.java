package lk.lankacare.medichannel.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import lk.lankacare.medichannel.entity.Doctor;

public interface DoctorRepository extends JpaRepository<Doctor, Long> {

    Optional<Doctor> findByUserId(Long userId);

    boolean existsBySlmcRegNo(String slmcRegNo);

    boolean existsByUserId(Long userId);

    // --- added by m2 ---
    @org.springframework.data.jpa.repository.Query(
            value = """
                    SELECT doctor
                    FROM Doctor doctor
                    JOIN FETCH doctor.specialisation
                    WHERE doctor.active = true
                      AND (:name IS NULL OR
                           LOWER(doctor.fullName) LIKE LOWER(CONCAT('%', :name, '%')))
                      AND (:specialisationId IS NULL OR doctor.specialisation.id = :specialisationId)
                      AND ((:date IS NULL AND :type IS NULL) OR EXISTS (
                           SELECT session.id
                           FROM Session session
                           WHERE session.doctor = doctor
                             AND session.status IN :sessionStatuses
                             AND (:date IS NULL OR session.sessionDate = :date)
                             AND (:type IS NULL OR session.sessionType = :type)
                      ))
                    ORDER BY doctor.fullName ASC
                    """,
            countQuery = """
                    SELECT COUNT(doctor)
                    FROM Doctor doctor
                    WHERE doctor.active = true
                      AND (:name IS NULL OR
                           LOWER(doctor.fullName) LIKE LOWER(CONCAT('%', :name, '%')))
                      AND (:specialisationId IS NULL OR doctor.specialisation.id = :specialisationId)
                      AND ((:date IS NULL AND :type IS NULL) OR EXISTS (
                           SELECT session.id
                           FROM Session session
                           WHERE session.doctor = doctor
                             AND session.status IN :sessionStatuses
                             AND (:date IS NULL OR session.sessionDate = :date)
                             AND (:type IS NULL OR session.sessionType = :type)
                      ))
                    """)
    org.springframework.data.domain.Page<Doctor> searchPublicDoctors(
            @org.springframework.data.repository.query.Param("name") String name,
            @org.springframework.data.repository.query.Param("specialisationId") Long specialisationId,
            @org.springframework.data.repository.query.Param("date") java.time.LocalDate date,
            @org.springframework.data.repository.query.Param("type")
                    lk.lankacare.medichannel.entity.enums.SessionType type,
            @org.springframework.data.repository.query.Param("sessionStatuses")
                    java.util.Collection<lk.lankacare.medichannel.entity.enums.SessionStatus> sessionStatuses,
            org.springframework.data.domain.Pageable pageable);

    @org.springframework.data.jpa.repository.Query("""
            SELECT feedback.doctor.id AS doctorId,
                   AVG(feedback.rating) AS averageRating,
                   COUNT(feedback.id) AS ratingCount
            FROM Feedback feedback
            WHERE feedback.doctor.id IN :doctorIds
              AND feedback.status = :status
            GROUP BY feedback.doctor.id
            """)
    java.util.List<PublicDoctorRating> findApprovedRatingSummaries(
            @org.springframework.data.repository.query.Param("doctorIds") java.util.Collection<Long> doctorIds,
            @org.springframework.data.repository.query.Param("status")
                    lk.lankacare.medichannel.entity.enums.FeedbackStatus status);

    @org.springframework.data.jpa.repository.Query("""
            SELECT session.doctor.id AS doctorId,
                   MIN(session.sessionDate) AS nextSessionDate
            FROM Session session
            WHERE session.doctor.id IN :doctorIds
              AND session.status IN :sessionStatuses
              AND ((:requestedDate IS NOT NULL AND session.sessionDate = :requestedDate)
                   OR (:requestedDate IS NULL AND session.sessionDate >= :today))
              AND (:type IS NULL OR session.sessionType = :type)
            GROUP BY session.doctor.id
            """)
    java.util.List<PublicDoctorNextSession> findNextSessionDates(
            @org.springframework.data.repository.query.Param("doctorIds") java.util.Collection<Long> doctorIds,
            @org.springframework.data.repository.query.Param("sessionStatuses")
                    java.util.Collection<lk.lankacare.medichannel.entity.enums.SessionStatus> sessionStatuses,
            @org.springframework.data.repository.query.Param("today") java.time.LocalDate today,
            @org.springframework.data.repository.query.Param("requestedDate") java.time.LocalDate requestedDate,
            @org.springframework.data.repository.query.Param("type")
                    lk.lankacare.medichannel.entity.enums.SessionType type);

    java.util.Optional<Doctor> findByIdAndActiveTrue(Long id);

    interface PublicDoctorRating {
        Long getDoctorId();

        Double getAverageRating();

        long getRatingCount();
    }

    interface PublicDoctorNextSession {
        Long getDoctorId();

        java.time.LocalDate getNextSessionDate();
    }
}
