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

    // --- added by m4 ---
    boolean existsBySessionIdAndStatus(Long sessionId, AppointmentStatus status);

    Optional<Appointment> findFirstBySessionIdAndStatusOrderByAppointmentNumberAsc(Long sessionId,
                                                                                   AppointmentStatus status);
}
