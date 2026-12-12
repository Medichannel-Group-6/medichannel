package lk.lankacare.medichannel.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.repository.query.Param;

import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import java.time.LocalDate;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {

    List<Appointment> findBySessionIdOrderByAppointmentNumber(Long sessionId);

    Optional<Appointment> findByBookingRef(String bookingRef);

    /** BR-04 service check: pass CANCELLED to find an active booking. */
    boolean existsBySessionIdAndPatientIdAndStatusNot(Long sessionId, Long patientId, AppointmentStatus status);

    long countBySessionIdAndStatusIn(Long sessionId, Collection<AppointmentStatus> statuses);

    Page<Appointment> findByPatientId(Long patientId, Pageable pageable);

    List<Appointment> findBySessionIdAndStatusInOrderByAppointmentNumber(Long sessionId,
                                                                        Collection<AppointmentStatus> statuses);

    // --- added by m2 ---
    @org.springframework.data.jpa.repository.Query("""
            SELECT appointment.session.id AS sessionId,
                   SUM(CASE WHEN appointment.status = :bookedStatus THEN 1 ELSE 0 END) AS bookedCount,
                   SUM(CASE WHEN appointment.status = :arrivedStatus THEN 1 ELSE 0 END) AS arrivedCount,
                   SUM(CASE WHEN appointment.status = :completedStatus THEN 1 ELSE 0 END) AS completedCount
            FROM Appointment appointment
            WHERE appointment.session.id IN :sessionIds
              AND appointment.status IN :countedStatuses
            GROUP BY appointment.session.id
            """)
    List<SessionAppointmentCounts> countBySessionIdsGrouped(
            @org.springframework.data.repository.query.Param("sessionIds") Collection<Long> sessionIds,
            @org.springframework.data.repository.query.Param("bookedStatus") AppointmentStatus bookedStatus,
            @org.springframework.data.repository.query.Param("arrivedStatus") AppointmentStatus arrivedStatus,
            @org.springframework.data.repository.query.Param("completedStatus") AppointmentStatus completedStatus,
            @org.springframework.data.repository.query.Param("countedStatuses")
                    Collection<AppointmentStatus> countedStatuses);

    interface SessionAppointmentCounts {
        Long getSessionId();

        Long getBookedCount();

        Long getArrivedCount();

        Long getCompletedCount();
    }

    // --- added by m4 ---
    boolean existsBySessionIdAndStatus(Long sessionId, AppointmentStatus status);

    Optional<Appointment> findFirstBySessionIdAndStatusOrderByAppointmentNumberAsc(Long sessionId,
                                                                                   AppointmentStatus status);

    // --- added by m3 ---
    boolean existsByBookingRef(String bookingRef);

    @EntityGraph(attributePaths = {"session", "session.doctor", "session.doctor.specialisation", "session.room"})
    @Query("select a from Appointment a where a.id = :id")
    Optional<Appointment> findDetailById(@Param("id") Long id);

    @EntityGraph(attributePaths = {"session", "session.doctor", "session.doctor.specialisation", "session.room"})
    @Query("select a from Appointment a where a.patient.id = :patientId "
            + "and a.session.sessionDate >= :today "
            + "and a.status in :activeStatuses order by a.session.sessionDate, a.session.startTime, a.appointmentNumber")
    Page<Appointment> findUpcomingForPatient(@Param("patientId") Long patientId, @Param("today") LocalDate today,
                                             @Param("activeStatuses") Collection<AppointmentStatus> activeStatuses,
                                             Pageable pageable);

    @EntityGraph(attributePaths = {"session", "session.doctor", "session.doctor.specialisation", "session.room"})
    @Query("select a from Appointment a where a.patient.id = :patientId "
            + "and not (a.session.sessionDate >= :today and a.status in :activeStatuses) "
            + "order by a.session.sessionDate desc, a.session.startTime desc, a.appointmentNumber desc")
    Page<Appointment> findPastForPatient(@Param("patientId") Long patientId, @Param("today") LocalDate today,
                                         @Param("activeStatuses") Collection<AppointmentStatus> activeStatuses,
                                         Pageable pageable);

    @EntityGraph(attributePaths = {"session", "session.doctor", "session.doctor.specialisation", "session.room",
            "patient"})
    @Query("select a from Appointment a where a.id = :id")
    Optional<Appointment> findForReceptionById(@Param("id") Long id);

    @EntityGraph(attributePaths = {"session", "session.doctor", "session.doctor.specialisation", "session.room",
            "patient"})
    Page<Appointment> findBySessionSessionDate(LocalDate date, Pageable pageable);

    @EntityGraph(attributePaths = {"session", "session.doctor", "session.doctor.specialisation", "session.room",
            "patient"})
    Page<Appointment> findBySessionSessionDateAndSessionId(LocalDate date, Long sessionId, Pageable pageable);

    @EntityGraph(attributePaths = {"session", "session.doctor", "session.doctor.specialisation", "session.room",
            "patient"})
    Page<Appointment> findByBookingRef(String bookingRef, Pageable pageable);

    @EntityGraph(attributePaths = {"session", "session.doctor", "session.doctor.specialisation", "session.room",
            "patient"})
    Page<Appointment> findByPatientNicHash(String nicHash, Pageable pageable);

    long countBySessionIdAndAppointmentNumberGreaterThanAndAppointmentNumberLessThanAndStatusIn(
            Long sessionId, int afterNumber, int beforeNumber, Collection<AppointmentStatus> statuses);

    @EntityGraph(attributePaths = {"session", "session.doctor", "session.doctor.specialisation", "session.room",
            "patient"})
    @Query("select a from Appointment a where a.session.sessionDate = :date "
            + "order by a.session.id, a.appointmentNumber")
    Page<Appointment> findReceptionByDate(@Param("date") LocalDate date, Pageable pageable);

    @EntityGraph(attributePaths = {"session", "session.doctor", "session.doctor.specialisation", "session.room",
            "patient"})
    @Query("select a from Appointment a where a.session.sessionDate = :date and a.session.id = :sessionId "
            + "order by a.session.id, a.appointmentNumber")
    Page<Appointment> findReceptionByDateAndSession(@Param("date") LocalDate date,
                                                    @Param("sessionId") Long sessionId, Pageable pageable);
}
