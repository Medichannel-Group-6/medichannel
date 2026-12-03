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
}
