package lk.lankacare.medichannel.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import lk.lankacare.medichannel.entity.Patient;

public interface PatientRepository extends JpaRepository<Patient, Long> {

    Optional<Patient> findByUserId(Long userId);

    Optional<Patient> findByNicHash(String nicHash);

    boolean existsByNicHash(String nicHash);
}
