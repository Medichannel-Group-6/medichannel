package lk.lankacare.medichannel.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lk.lankacare.medichannel.dto.consultation.ConsultationDto;
import lk.lankacare.medichannel.security.CurrentUser;
import lk.lankacare.medichannel.service.ConsultationService;

@RestController
@RequestMapping("/api/consultations")
@PreAuthorize("isAuthenticated()")
public class ConsultationController {

    private final ConsultationService consultationService;

    public ConsultationController(ConsultationService consultationService) {
        this.consultationService = consultationService;
    }

    @GetMapping("/{id}")
    public ConsultationDto get(@PathVariable Long id) {
        return consultationService.get(CurrentUser.get(), id);
    }

    @GetMapping("/by-appointment/{appointmentId}")
    public ConsultationDto getByAppointment(@PathVariable Long appointmentId) {
        return consultationService.getByAppointment(CurrentUser.get(), appointmentId);
    }
}
