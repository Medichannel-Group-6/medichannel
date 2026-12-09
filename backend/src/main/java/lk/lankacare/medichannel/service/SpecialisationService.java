package lk.lankacare.medichannel.service;

import java.util.List;
import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.dto.catalogue.SpecialisationDto;
import lk.lankacare.medichannel.dto.catalogue.SpecialisationRequest;
import lk.lankacare.medichannel.entity.Specialisation;
import lk.lankacare.medichannel.repository.SpecialisationRepository;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reads and maintains the hospital's specialisation catalogue. */
@Service
public class SpecialisationService {

    private final SpecialisationRepository specialisationRepository;

    public SpecialisationService(SpecialisationRepository specialisationRepository) {
        this.specialisationRepository = specialisationRepository;
    }

    @Transactional(readOnly = true)
    @Cacheable(cacheNames = "specialisations")
    public List<SpecialisationDto> publicList() {
        return specialisationRepository.findByActiveTrueOrderByName().stream()
                .map(SpecialisationService::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SpecialisationDto> managerList() {
        return specialisationRepository.findAll(Sort.by(Sort.Direction.ASC, "name")).stream()
                .map(SpecialisationService::toDto)
                .toList();
    }

    @Transactional
    @CacheEvict(cacheNames = {"specialisations", "publicDoctors", "publicDoctor"}, allEntries = true)
    public SpecialisationDto create(SpecialisationRequest request) {
        String name = request.name().trim();
        ensureNameAvailable(name, null);
        Specialisation specialisation = new Specialisation(name, normaliseDescription(request.description()));
        return toDto(specialisationRepository.save(specialisation));
    }

    @Transactional
    @CacheEvict(cacheNames = {"specialisations", "publicDoctors", "publicDoctor"}, allEntries = true)
    public SpecialisationDto update(Long id, SpecialisationRequest request) {
        Specialisation specialisation = findById(id);
        String name = request.name().trim();
        ensureNameAvailable(name, id);
        specialisation.setName(name);
        specialisation.setDescription(normaliseDescription(request.description()));
        return toDto(specialisationRepository.save(specialisation));
    }

    @Transactional
    @CacheEvict(cacheNames = {"specialisations", "publicDoctors", "publicDoctor"}, allEntries = true)
    public SpecialisationDto setActive(Long id, boolean active) {
        Specialisation specialisation = findById(id);
        specialisation.setActive(active);
        return toDto(specialisationRepository.save(specialisation));
    }

    private Specialisation findById(Long id) {
        return specialisationRepository.findById(id).orElseThrow(NotFoundException::new);
    }

    private void ensureNameAvailable(String name, Long currentId) {
        boolean taken = currentId == null
                ? specialisationRepository.existsByNameIgnoreCase(name)
                : specialisationRepository.existsByNameIgnoreCaseAndIdNot(name, currentId);
        if (taken) {
            throw new ConflictException(ErrorCode.NAME_TAKEN);
        }
    }

    private static String normaliseDescription(String description) {
        return description == null || description.isBlank() ? null : description.trim();
    }

    private static SpecialisationDto toDto(Specialisation specialisation) {
        return new SpecialisationDto(
                specialisation.getId(),
                specialisation.getName(),
                specialisation.getDescription(),
                specialisation.isActive());
    }
}
