package lk.lankacare.medichannel.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import lk.lankacare.medichannel.entity.Doctor;

public interface DoctorRepository extends JpaRepository<Doctor, Long> {

    Optional<Doctor> findByUserId(Long userId);

    boolean existsBySlmcRegNo(String slmcRegNo);

    boolean existsByUserId(Long userId);
}
