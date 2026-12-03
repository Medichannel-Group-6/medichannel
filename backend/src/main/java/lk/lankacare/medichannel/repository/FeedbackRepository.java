package lk.lankacare.medichannel.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import lk.lankacare.medichannel.entity.Feedback;
import lk.lankacare.medichannel.entity.enums.FeedbackStatus;

public interface FeedbackRepository extends JpaRepository<Feedback, Long> {

    boolean existsByAppointmentId(Long appointmentId);

    Page<Feedback> findByDoctorIdAndStatus(Long doctorId, FeedbackStatus status, Pageable pageable);

    Page<Feedback> findByStatus(FeedbackStatus status, Pageable pageable);
}
