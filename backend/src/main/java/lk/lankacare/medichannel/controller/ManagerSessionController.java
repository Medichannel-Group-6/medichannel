package lk.lankacare.medichannel.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.session.CancelRequest;
import lk.lankacare.medichannel.dto.session.CancelResultDto;
import lk.lankacare.medichannel.dto.session.DelayRequest;
import lk.lankacare.medichannel.dto.session.ManagerSessionDto;
import lk.lankacare.medichannel.dto.session.SessionRequest;
import lk.lankacare.medichannel.entity.enums.SessionStatus;
import lk.lankacare.medichannel.service.SessionService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Manager endpoints for listing, creating, and editing sessions. */
@RestController
@RequestMapping("/api/manager/sessions")
@PreAuthorize("hasRole('MANAGER')")
@Validated
public class ManagerSessionController {

    private final SessionService sessionService;

    public ManagerSessionController(SessionService sessionService) {
        this.sessionService = sessionService;
    }

    @GetMapping
    public PageResponse<ManagerSessionDto> list(
            @RequestParam(required = false) java.time.LocalDate date,
            @RequestParam(required = false) @Positive Long doctorId,
            @RequestParam(required = false) SessionStatus status,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return sessionService.list(date, doctorId, status, page, size);
    }

    @GetMapping("/{id}")
    public ManagerSessionDto get(@PathVariable @Positive Long id) {
        return sessionService.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ManagerSessionDto create(@Valid @RequestBody SessionRequest request) {
        return sessionService.create(request);
    }

    @PutMapping("/{id}")
    public ManagerSessionDto update(
            @PathVariable @Positive Long id,
            @Valid @RequestBody SessionRequest request) {
        return sessionService.update(id, request);
    }

    @PostMapping("/{id}/open")
    public ManagerSessionDto open(@PathVariable @Positive Long id) {
        return sessionService.open(id);
    }

    @PostMapping("/{id}/delay")
    public ManagerSessionDto delay(
            @PathVariable @Positive Long id,
            @Valid @RequestBody DelayRequest request) {
        return sessionService.delay(id, request);
    }

    @PostMapping("/{id}/cancel")
    public CancelResultDto cancel(
            @PathVariable @Positive Long id,
            @Valid @RequestBody CancelRequest request) {
        return sessionService.cancel(id, request);
    }
}
