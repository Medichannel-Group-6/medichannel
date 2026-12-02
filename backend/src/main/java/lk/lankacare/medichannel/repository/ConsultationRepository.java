package lk.lankacare.medichannel.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import lk.lankacare.medichannel.entity.Consultation;

public interface ConsultationRepository extends JpaRepository<Consultation, Long> {

    Optional<Consultation> findByAppointmentId(Long appointmentId);
}
