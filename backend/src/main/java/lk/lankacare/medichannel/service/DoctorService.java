package lk.lankacare.medichannel.service;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import lk.lankacare.medichannel.common.exception.BadRequestException;
import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.catalogue.DoctorAccountDto;
import lk.lankacare.medichannel.dto.catalogue.DoctorRequest;
import lk.lankacare.medichannel.dto.catalogue.ManagerDoctorDto;
import lk.lankacare.medichannel.entity.Doctor;
import lk.lankacare.medichannel.entity.Specialisation;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.repository.DoctorRepository;
import lk.lankacare.medichannel.repository.SpecialisationRepository;
import lk.lankacare.medichannel.repository.UserRepository;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Manages doctor profiles and the catalogue-facing doctor account links. */
@Service
public class DoctorService {

    private static final int MAX_PAGE_SIZE = 100;

    private final DoctorRepository doctorRepository;
    private final SpecialisationRepository specialisationRepository;
    private final UserRepository userRepository;

    public DoctorService(
            DoctorRepository doctorRepository,
            SpecialisationRepository specialisationRepository,
            UserRepository userRepository) {
        this.doctorRepository = doctorRepository;
        this.specialisationRepository = specialisationRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public PageResponse<ManagerDoctorDto> managerList(Long specialisationId, int page, int size) {
        Page<Doctor> doctors = doctorRepository.searchManagerDoctors(
                specialisationId,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE)));
        return PageResponse.of(doctors, DoctorService::toDto);
    }

    @Transactional(readOnly = true)
    public ManagerDoctorDto get(Long id) {
        return toDto(doctorRepository.findById(id).orElseThrow(NotFoundException::new));
    }

    @Transactional
    @CacheEvict(cacheNames = {"publicDoctors", "publicDoctor"}, allEntries = true)
    public ManagerDoctorDto create(DoctorRequest request) {
        if (request.userId() == null) {
            throw new BadRequestException("Choose a doctor account.");
        }
        User user = userRepository.findById(request.userId()).orElseThrow(NotFoundException::new);
        if (user.getRole() != Role.DOCTOR || !user.isActive()) {
            throw new BadRequestException("Choose an active doctor account.");
        }
        if (doctorRepository.existsByUserId(user.getId())) {
            throw new ConflictException(ErrorCode.CONFLICT, "This doctor account already has a profile.");
        }
        ensureSlmcAvailable(request.slmcRegNo(), null);
        Specialisation specialisation = findActiveSpecialisation(request.specialisationId());
        Doctor doctor = new Doctor(
                user,
                request.fullName().trim(),
                request.slmcRegNo().trim(),
                specialisation,
                request.qualifications().trim(),
                request.fee(),
                normaliseBio(request.bio()));
        return toDto(doctorRepository.save(doctor));
    }

    @Transactional
    @CacheEvict(cacheNames = {"publicDoctors", "publicDoctor"}, allEntries = true)
    public ManagerDoctorDto update(Long id, DoctorRequest request) {
        Doctor doctor = doctorRepository.findById(id).orElseThrow(NotFoundException::new);
        if (request.userId() != null && !request.userId().equals(doctor.getUser().getId())) {
            throw new BadRequestException("A doctor profile cannot be linked to a different account.");
        }
        ensureSlmcAvailable(request.slmcRegNo(), id);
        Specialisation specialisation = findActiveSpecialisation(request.specialisationId());
        doctor.setFullName(request.fullName().trim());
        doctor.setSlmcRegNo(request.slmcRegNo().trim());
        doctor.setSpecialisation(specialisation);
        doctor.setQualifications(request.qualifications().trim());
        doctor.setFee(request.fee());
        doctor.setBio(normaliseBio(request.bio()));
        return toDto(doctorRepository.save(doctor));
    }

    @Transactional
    @CacheEvict(cacheNames = {"publicDoctors", "publicDoctor"}, allEntries = true)
    public ManagerDoctorDto setActive(Long id, boolean active) {
        Doctor doctor = doctorRepository.findById(id).orElseThrow(NotFoundException::new);
        doctor.setActive(active);
        return toDto(doctorRepository.save(doctor));
    }

    @Transactional(readOnly = true)
    public List<DoctorAccountDto> unlinkedAccounts() {
        Set<Long> linkedUserIds = doctorRepository.findAll().stream()
                .map(doctor -> doctor.getUser().getId())
                .collect(Collectors.toSet());
        return userRepository.findByRoleAndActiveTrueOrderByDisplayNameAsc(Role.DOCTOR).stream()
                .filter(user -> !linkedUserIds.contains(user.getId()))
                .map(user -> new DoctorAccountDto(user.getId(), user.getDisplayName(), user.getEmail()))
                .toList();
    }

    private Specialisation findActiveSpecialisation(Long id) {
        Specialisation specialisation = specialisationRepository.findById(id)
                .orElseThrow(NotFoundException::new);
        if (!specialisation.isActive()) {
            throw new BadRequestException("Choose an active specialisation.");
        }
        return specialisation;
    }

    private void ensureSlmcAvailable(String slmcRegNo, Long currentId) {
        String value = slmcRegNo.trim();
        boolean taken = currentId == null
                ? doctorRepository.existsBySlmcRegNo(value)
                : doctorRepository.existsBySlmcRegNoAndIdNot(value, currentId);
        if (taken) {
            throw new ConflictException(ErrorCode.SLMC_TAKEN);
        }
    }

    private static String normaliseBio(String bio) {
        return bio == null || bio.isBlank() ? null : bio.trim();
    }

    private static ManagerDoctorDto toDto(Doctor doctor) {
        return new ManagerDoctorDto(
                doctor.getId(),
                doctor.getUser().getId(),
                doctor.getFullName(),
                doctor.getSlmcRegNo(),
                doctor.getSpecialisation().getId(),
                doctor.getSpecialisation().getName(),
                doctor.getQualifications(),
                doctor.getFee(),
                doctor.getBio(),
                doctor.isActive());
    }
}
