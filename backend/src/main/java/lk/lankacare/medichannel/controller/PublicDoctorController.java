package lk.lankacare.medichannel.controller;

import jakarta.validation.Valid;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.catalogue.PublicDoctorDto;
import lk.lankacare.medichannel.dto.catalogue.PublicDoctorSearch;
import lk.lankacare.medichannel.service.PublicDoctorService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Public search and profile endpoints for active doctors. */
@RestController
@RequestMapping("/api/public/doctors")
public class PublicDoctorController {

    private final PublicDoctorService publicDoctorService;

    public PublicDoctorController(PublicDoctorService publicDoctorService) {
        this.publicDoctorService = publicDoctorService;
    }

    @GetMapping
    public PageResponse<PublicDoctorDto> search(@Valid @ModelAttribute PublicDoctorSearch search) {
        return publicDoctorService.search(search);
    }

    @GetMapping("/{id}")
    public PublicDoctorDto get(@PathVariable Long id) {
        return publicDoctorService.get(id);
    }
}
