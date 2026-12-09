package lk.lankacare.medichannel.controller;

import java.util.List;
import lk.lankacare.medichannel.dto.catalogue.SpecialisationDto;
import lk.lankacare.medichannel.service.SpecialisationService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Public active-specialisation catalogue endpoint. */
@RestController
@RequestMapping("/api/public/specialisations")
public class PublicSpecialisationController {

    private final SpecialisationService specialisationService;

    public PublicSpecialisationController(SpecialisationService specialisationService) {
        this.specialisationService = specialisationService;
    }

    @GetMapping
    public List<SpecialisationDto> list() {
        return specialisationService.publicList();
    }
}
