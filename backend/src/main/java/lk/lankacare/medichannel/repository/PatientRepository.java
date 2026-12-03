package lk.lankacare.medichannel.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import lk.lankacare.medichannel.entity.Patient;

public interface PatientRepository extends JpaRepository<Patient, Long> {

    Optional<Patient> findByUserId(Long userId);

    Optional<Patient> findByNicHash(String nicHash);

    boolean existsByNicHash(String nicHash);

    /** One query for a whole page of users (admin user list shows customers by patient name). */
    List<Patient> findByUserIdIn(Collection<Long> userIds);
}
