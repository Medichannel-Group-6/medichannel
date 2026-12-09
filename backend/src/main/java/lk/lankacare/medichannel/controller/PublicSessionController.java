package lk.lankacare.medichannel.controller;

import java.time.LocalDate;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.session.PublicSessionDto;
import lk.lankacare.medichannel.entity.enums.SessionType;
import lk.lankacare.medichannel.service.PublicSessionService;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Public endpoints for session availability and details. */
@RestController
@RequestMapping("/api/public/sessions")
@Validated
public class PublicSessionController {

    private final PublicSessionService publicSessionService;

    public PublicSessionController(PublicSessionService publicSessionService) {
        this.publicSessionService = publicSessionService;
    }

    @GetMapping
    public PageResponse<PublicSessionDto> search(
            @RequestParam(required = false) @Positive Long doctorId,
            @RequestParam(required = false) @Positive Long specialisationId,
            @RequestParam(required = false) LocalDate date,
            @RequestParam(required = false) SessionType type,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return publicSessionService.search(doctorId, specialisationId, date, type, page, size);
    }

    @GetMapping("/{id}")
    public PublicSessionDto get(@PathVariable @Positive Long id) {
        return publicSessionService.get(id);
    }
}
