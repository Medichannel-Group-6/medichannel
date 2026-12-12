package lk.lankacare.medichannel.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.dto.patient.ProfileDto;
import lk.lankacare.medichannel.dto.patient.UpdateProfileRequest;
import lk.lankacare.medichannel.entity.Patient;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.repository.PatientRepository;
import lk.lankacare.medichannel.security.AuthUser;

@Service
public class PatientService {

    private final PatientRepository patientRepository;

    public PatientService(PatientRepository patientRepository) {
        this.patientRepository = patientRepository;
    }

    @Transactional(readOnly = true)
    public ProfileDto getOwnProfile(AuthUser user) {
        Patient patient = currentPatient(user);
        return toProfile(patient);
    }

    @Transactional
    public ProfileDto updateOwnProfile(AuthUser user, UpdateProfileRequest request) {
        Patient patient = currentPatient(user);
        patient.setFullName(request.fullName().trim());
        patient.setPhone(request.phone().trim());
        patient.setAddress(request.address().trim());
        patient.setGender(request.gender());
        return toProfile(patient);
    }

    @Transactional(readOnly = true)
    public Patient currentPatient(AuthUser user) {
        if (user.role() != Role.CUSTOMER) {
            throw new NotFoundException();
        }
        return patientRepository.findByUserId(user.id()).orElseThrow(NotFoundException::new);
    }

    private static ProfileDto toProfile(Patient patient) {
        return new ProfileDto(patient.getFullName(), patient.getNic(), patient.getDateOfBirth(),
                patient.getGender(), patient.getPhone(), patient.getUser().getEmail(), patient.getAddress());
    }
}
