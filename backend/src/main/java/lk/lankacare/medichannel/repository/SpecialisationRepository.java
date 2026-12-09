package lk.lankacare.medichannel.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import lk.lankacare.medichannel.entity.Specialisation;

public interface SpecialisationRepository extends JpaRepository<Specialisation, Long> {

    List<Specialisation> findByActiveTrueOrderByName();

    boolean existsByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCaseAndIdNot(String name, Long id);
}
