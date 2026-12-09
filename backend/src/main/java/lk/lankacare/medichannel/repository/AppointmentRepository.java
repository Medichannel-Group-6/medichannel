package lk.lankacare.medichannel.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;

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
}
