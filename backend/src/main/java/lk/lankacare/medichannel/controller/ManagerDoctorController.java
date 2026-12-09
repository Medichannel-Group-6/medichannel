package lk.lankacare.medichannel.controller;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.catalogue.DoctorAccountDto;
import lk.lankacare.medichannel.dto.catalogue.DoctorRequest;
import lk.lankacare.medichannel.dto.catalogue.DoctorStatusRequest;
import lk.lankacare.medichannel.dto.catalogue.ManagerDoctorDto;
import lk.lankacare.medichannel.service.DoctorService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Manager endpoints for doctor profiles and unlinked doctor accounts. */
@RestController
@RequestMapping("/api/manager")
@PreAuthorize("hasRole('MANAGER')")
@Validated
public class ManagerDoctorController {

    private final DoctorService doctorService;

    public ManagerDoctorController(DoctorService doctorService) {
        this.doctorService = doctorService;
    }

    @GetMapping("/doctors")
    public PageResponse<ManagerDoctorDto> list(
            @RequestParam(required = false) @Positive Long specialisationId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return doctorService.managerList(specialisationId, page, size);
    }

    @GetMapping("/doctors/{id}")
    public ManagerDoctorDto get(@PathVariable @Positive Long id) {
        return doctorService.get(id);
    }

    @PostMapping("/doctors")
    @ResponseStatus(HttpStatus.CREATED)
    public ManagerDoctorDto create(@Valid @RequestBody DoctorRequest request) {
        return doctorService.create(request);
    }

    @PutMapping("/doctors/{id}")
    public ManagerDoctorDto update(
            @PathVariable @Positive Long id,
            @Valid @RequestBody DoctorRequest request) {
        return doctorService.update(id, request);
    }

    @PatchMapping("/doctors/{id}/status")
    public ManagerDoctorDto setActive(
            @PathVariable @Positive Long id,
            @Valid @RequestBody DoctorStatusRequest request) {
        return doctorService.setActive(id, request.active());
    }

    @GetMapping("/doctor-accounts/unlinked")
    public List<DoctorAccountDto> unlinkedAccounts() {
        return doctorService.unlinkedAccounts();
    }
}
