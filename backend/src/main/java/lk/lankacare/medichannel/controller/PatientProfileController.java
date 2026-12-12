package lk.lankacare.medichannel.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import lk.lankacare.medichannel.dto.patient.ProfileDto;
import lk.lankacare.medichannel.dto.patient.UpdateProfileRequest;
import lk.lankacare.medichannel.security.CurrentUser;
import lk.lankacare.medichannel.service.PatientService;

@RestController
@RequestMapping("/api/patient/profile")
@PreAuthorize("hasRole('CUSTOMER')")
public class PatientProfileController {

    private final PatientService patientService;

    public PatientProfileController(PatientService patientService) {
        this.patientService = patientService;
    }

    @GetMapping
    public ProfileDto getProfile() {
        return patientService.getOwnProfile(CurrentUser.get());
    }

    @PutMapping
    public ProfileDto updateProfile(@Valid @RequestBody UpdateProfileRequest request) {
        return patientService.updateOwnProfile(CurrentUser.get(), request);
    }
}
