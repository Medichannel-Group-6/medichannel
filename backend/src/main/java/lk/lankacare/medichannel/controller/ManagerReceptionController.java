package lk.lankacare.medichannel.controller;

import java.time.Clock;
import java.time.LocalDate;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.reception.PatientLookupDto;
import lk.lankacare.medichannel.dto.reception.PatientLookupRequest;
import lk.lankacare.medichannel.dto.reception.PaymentRequest;
import lk.lankacare.medichannel.dto.reception.ReceptionAppointmentDto;
import lk.lankacare.medichannel.dto.reception.WalkInBookingRequest;
import lk.lankacare.medichannel.security.CurrentUser;
import lk.lankacare.medichannel.service.ReceptionService;

@RestController
@RequestMapping("/api/manager/reception")
@PreAuthorize("hasRole('MANAGER')")
public class ManagerReceptionController {

    private final ReceptionService receptionService;
    private final Clock clock;

    public ManagerReceptionController(ReceptionService receptionService, Clock clock) {
        this.receptionService = receptionService;
        this.clock = clock;
    }

    @GetMapping("/appointments")
    public PageResponse<ReceptionAppointmentDto> appointments(
            @RequestParam(required = false) LocalDate date,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Long sessionId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return receptionService.search(date == null ? LocalDate.now(clock) : date, q, sessionId,
                PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size)),
                        Sort.by("appointmentNumber").ascending()));
    }

    @PostMapping("/appointments/{id}/arrive")
    public ReceptionAppointmentDto arrive(@PathVariable Long id) {
        return receptionService.arrive(id);
    }

    @PostMapping("/appointments/{id}/payment")
    public ReceptionAppointmentDto payment(@PathVariable Long id, @Valid @RequestBody PaymentRequest request) {
        return receptionService.recordPayment(id, request);
    }

    @PostMapping("/patients/lookup")
    public PatientLookupDto lookup(@Valid @RequestBody PatientLookupRequest request) {
        return receptionService.lookupByNic(request.nic());
    }

    @PostMapping("/walk-in")
    @ResponseStatus(HttpStatus.CREATED)
    public ReceptionAppointmentDto walkIn(@Valid @RequestBody WalkInBookingRequest request) {
        return receptionService.walkIn(request, CurrentUser.get());
    }
}
