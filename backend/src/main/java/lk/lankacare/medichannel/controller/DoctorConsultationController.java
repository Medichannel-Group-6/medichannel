package lk.lankacare.medichannel.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import lk.lankacare.medichannel.dto.consultation.ConsultationDto;
import lk.lankacare.medichannel.dto.consultation.NotesRequest;
import lk.lankacare.medichannel.dto.queue.QueueActionResultDto;
import lk.lankacare.medichannel.security.CurrentUser;
import lk.lankacare.medichannel.service.ConsultationService;

@RestController
@RequestMapping("/api/doctor/consultations")
@PreAuthorize("hasRole('DOCTOR')")
public class DoctorConsultationController {

    private final ConsultationService consultationService;

    public DoctorConsultationController(ConsultationService consultationService) {
        this.consultationService = consultationService;
    }

    @PutMapping("/{id}/notes")
    public ConsultationDto updateNotes(@PathVariable Long id, @Valid @RequestBody NotesRequest request) {
        return consultationService.updateNotes(CurrentUser.get(), id, request);
    }

    @PostMapping("/{id}/end")
    public QueueActionResultDto end(@PathVariable Long id) {
        return consultationService.end(CurrentUser.get(), id);
    }
}
