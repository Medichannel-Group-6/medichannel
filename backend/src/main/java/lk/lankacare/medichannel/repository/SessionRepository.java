package lk.lankacare.medichannel.repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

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
    @org.springframework.data.jpa.repository.Query("""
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
            @org.springframework.data.repository.query.Param("doctorId") Long doctorId,
            @org.springframework.data.repository.query.Param("sessionDate") LocalDate sessionDate,
            @org.springframework.data.repository.query.Param("startTime") java.time.LocalTime startTime,
            @org.springframework.data.repository.query.Param("endTime") java.time.LocalTime endTime,
            @org.springframework.data.repository.query.Param("excludeId") Long excludeId,
            @org.springframework.data.repository.query.Param("cancelledStatus") SessionStatus cancelledStatus);

    @org.springframework.data.jpa.repository.Query("""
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
            @org.springframework.data.repository.query.Param("roomId") Long roomId,
            @org.springframework.data.repository.query.Param("sessionDate") LocalDate sessionDate,
            @org.springframework.data.repository.query.Param("startTime") java.time.LocalTime startTime,
            @org.springframework.data.repository.query.Param("endTime") java.time.LocalTime endTime,
            @org.springframework.data.repository.query.Param("excludeId") Long excludeId,
            @org.springframework.data.repository.query.Param("cancelledStatus") SessionStatus cancelledStatus);

    @org.springframework.data.jpa.repository.Query(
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
    org.springframework.data.domain.Page<Session> searchManagerSessions(
            @org.springframework.data.repository.query.Param("date") LocalDate date,
            @org.springframework.data.repository.query.Param("doctorId") Long doctorId,
            @org.springframework.data.repository.query.Param("status") SessionStatus status,
            org.springframework.data.domain.Pageable pageable);

    @org.springframework.data.jpa.repository.Query("""
            SELECT appointment.session.id AS sessionId, COUNT(appointment.id) AS activeCount
            FROM Appointment appointment
            WHERE appointment.session.id IN :sessionIds
              AND appointment.status IN :statuses
            GROUP BY appointment.session.id
            """)
    List<ActiveAppointmentCount> countActiveAppointments(
            @org.springframework.data.repository.query.Param("sessionIds") Collection<Long> sessionIds,
            @org.springframework.data.repository.query.Param("statuses")
                    Collection<lk.lankacare.medichannel.entity.enums.AppointmentStatus> statuses);

    interface ActiveAppointmentCount {
        Long getSessionId();

        Long getActiveCount();
    }
}
