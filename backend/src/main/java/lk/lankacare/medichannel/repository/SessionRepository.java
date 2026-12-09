package lk.lankacare.medichannel.repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.enums.SessionStatus;

public interface SessionRepository extends JpaRepository<Session, Long> {

    /**
     * SELECT ... FOR UPDATE. Concurrent bookings for the same session wait here, so
     * Session.issueNextNumber() never hands out a duplicate number (BR-03).
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Session s where s.id = :id")
    Optional<Session> findByIdForUpdate(@Param("id") Long id);

    List<Session> findByDoctorIdAndSessionDate(Long doctorId, LocalDate sessionDate);

    List<Session> findByRoomIdAndSessionDate(Long roomId, LocalDate sessionDate);

    List<Session> findBySessionDateAndStatusIn(LocalDate sessionDate, Collection<SessionStatus> statuses);

    // --- added by m2 ---
    @Query("""
            SELECT CASE WHEN COUNT(session) > 0 THEN true ELSE false END
            FROM Session session
            WHERE session.doctor.id = :doctorId
              AND session.sessionDate = :sessionDate
              AND session.status <> :cancelledStatus
              AND (:excludeId IS NULL OR session.id <> :excludeId)
              AND :startTime < session.endTime
              AND :endTime > session.startTime
            """)
    boolean existsDoctorOverlap(
            @Param("doctorId") Long doctorId,
            @Param("sessionDate") LocalDate sessionDate,
            @Param("startTime") java.time.LocalTime startTime,
            @Param("endTime") java.time.LocalTime endTime,
            @Param("excludeId") Long excludeId,
            @Param("cancelledStatus") SessionStatus cancelledStatus);

    @Query("""
            SELECT CASE WHEN COUNT(session) > 0 THEN true ELSE false END
            FROM Session session
            WHERE session.room.id = :roomId
              AND session.sessionDate = :sessionDate
              AND session.status <> :cancelledStatus
              AND (:excludeId IS NULL OR session.id <> :excludeId)
              AND :startTime < session.endTime
              AND :endTime > session.startTime
            """)
    boolean existsRoomOverlap(
            @Param("roomId") Long roomId,
            @Param("sessionDate") LocalDate sessionDate,
            @Param("startTime") java.time.LocalTime startTime,
            @Param("endTime") java.time.LocalTime endTime,
            @Param("excludeId") Long excludeId,
            @Param("cancelledStatus") SessionStatus cancelledStatus);

    @Query(
            value = """
                    SELECT session
                    FROM Session session
                    JOIN FETCH session.doctor doctor
                    JOIN FETCH doctor.specialisation
                    LEFT JOIN FETCH session.room
                    WHERE (:date IS NULL OR session.sessionDate = :date)
                      AND (:doctorId IS NULL OR doctor.id = :doctorId)
                      AND (:status IS NULL OR session.status = :status)
                    ORDER BY session.sessionDate ASC, session.startTime ASC
                    """,
            countQuery = """
                    SELECT COUNT(session)
                    FROM Session session
                    WHERE (:date IS NULL OR session.sessionDate = :date)
                      AND (:doctorId IS NULL OR session.doctor.id = :doctorId)
                      AND (:status IS NULL OR session.status = :status)
                    """)
    Page<Session> searchManagerSessions(
            @Param("date") LocalDate date,
            @Param("doctorId") Long doctorId,
            @Param("status") SessionStatus status,
            Pageable pageable);

    @Query("""
            SELECT appointment.session.id AS sessionId, COUNT(appointment.id) AS activeCount
            FROM Appointment appointment
            WHERE appointment.session.id IN :sessionIds
              AND appointment.status IN :statuses
            GROUP BY appointment.session.id
            """)
    List<ActiveAppointmentCount> countActiveAppointments(
            @Param("sessionIds") Collection<Long> sessionIds,
            @Param("statuses") Collection<lk.lankacare.medichannel.entity.enums.AppointmentStatus> statuses);

    interface ActiveAppointmentCount {
        Long getSessionId();

        Long getActiveCount();
    }

    @Query(
            value = """
                    SELECT session
                    FROM Session session
                    JOIN FETCH session.doctor doctor
                    JOIN FETCH doctor.specialisation
                    LEFT JOIN FETCH session.room
                    WHERE session.sessionDate = :date
                      AND session.status IN :statuses
                      AND (:doctorId IS NULL OR doctor.id = :doctorId)
                      AND (:specialisationId IS NULL OR doctor.specialisation.id = :specialisationId)
                      AND (:type IS NULL OR session.sessionType = :type)
                    ORDER BY session.sessionDate ASC, session.startTime ASC
                    """,
            countQuery = """
                    SELECT COUNT(session)
                    FROM Session session
                    WHERE session.sessionDate = :date
                      AND session.status IN :statuses
                      AND (:doctorId IS NULL OR session.doctor.id = :doctorId)
                      AND (:specialisationId IS NULL
                           OR session.doctor.specialisation.id = :specialisationId)
                      AND (:type IS NULL OR session.sessionType = :type)
                    """)
    Page<Session> searchPublicSessions(
            @Param("doctorId") Long doctorId,
            @Param("specialisationId") Long specialisationId,
            @Param("date") LocalDate date,
            @Param("type")
                    lk.lankacare.medichannel.entity.enums.SessionType type,
            @Param("statuses")
                    Collection<SessionStatus> statuses,
            Pageable pageable);

    @Query("""
            SELECT session
            FROM Session session
            JOIN FETCH session.doctor doctor
            JOIN FETCH doctor.specialisation
            LEFT JOIN FETCH session.room
            WHERE session.id = :id
            """)
    Optional<Session> findPublicSessionById(
            @Param("id") Long id);

    @Query("""
            SELECT session
            FROM Session session
            LEFT JOIN FETCH session.room
            WHERE session.doctor.id = :doctorId
              AND session.sessionDate BETWEEN :from AND :to
            ORDER BY session.sessionDate ASC, session.startTime ASC
            """)
    List<Session> findDoctorSessions(
            @Param("doctorId") Long doctorId,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);
}
