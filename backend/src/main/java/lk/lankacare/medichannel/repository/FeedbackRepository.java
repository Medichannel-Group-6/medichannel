package lk.lankacare.medichannel.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import lk.lankacare.medichannel.entity.Feedback;
import lk.lankacare.medichannel.entity.enums.FeedbackStatus;

public interface FeedbackRepository extends JpaRepository<Feedback, Long> {

    boolean existsByAppointmentId(Long appointmentId);

    Page<Feedback> findByDoctorIdAndStatus(Long doctorId, FeedbackStatus status, Pageable pageable);

    Page<Feedback> findByStatus(FeedbackStatus status, Pageable pageable);

    // --- added by m3 ---
    @EntityGraph(attributePaths = {"doctor", "appointment"})
    @Query("select f from Feedback f where f.doctor.id = :doctorId and f.status = :status order by f.createdAt desc")
    Page<Feedback> findDoctorFeedback(@Param("doctorId") Long doctorId, @Param("status") FeedbackStatus status,
                                      Pageable pageable);

    @EntityGraph(attributePaths = {"doctor", "appointment"})
    @Query("select f from Feedback f where f.status = :status order by f.createdAt desc")
    Page<Feedback> findFeedbackByStatus(@Param("status") FeedbackStatus status, Pageable pageable);

    @EntityGraph(attributePaths = {"doctor", "appointment"})
    @Query("select f from Feedback f order by f.createdAt desc")
    Page<Feedback> findAllForManager(Pageable pageable);
}
