package lk.lankacare.medichannel.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.util.List;
import lk.lankacare.medichannel.dto.catalogue.SpecialisationDto;
import lk.lankacare.medichannel.dto.catalogue.SpecialisationRequest;
import lk.lankacare.medichannel.dto.catalogue.SpecialisationStatusRequest;
import lk.lankacare.medichannel.service.SpecialisationService;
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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Manager endpoints for maintaining medical specialisations. */
@RestController
@RequestMapping("/api/manager/specialisations")
@PreAuthorize("hasRole('MANAGER')")
@Validated
public class ManagerSpecialisationController {

    private final SpecialisationService specialisationService;

    public ManagerSpecialisationController(SpecialisationService specialisationService) {
        this.specialisationService = specialisationService;
    }

    @GetMapping
    public List<SpecialisationDto> list() {
        return specialisationService.managerList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SpecialisationDto create(@Valid @RequestBody SpecialisationRequest request) {
        return specialisationService.create(request);
    }

    @PutMapping("/{id}")
    public SpecialisationDto update(
            @PathVariable @Positive Long id,
            @Valid @RequestBody SpecialisationRequest request) {
        return specialisationService.update(id, request);
    }

    @PatchMapping("/{id}/status")
    public SpecialisationDto setActive(
            @PathVariable @Positive Long id,
            @Valid @RequestBody SpecialisationStatusRequest request) {
        return specialisationService.setActive(id, request.active());
    }
}
