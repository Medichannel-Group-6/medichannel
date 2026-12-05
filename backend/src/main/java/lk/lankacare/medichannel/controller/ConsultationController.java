package lk.lankacare.medichannel.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.chat.ChatMessageDto;
import lk.lankacare.medichannel.dto.consultation.ConsultationDto;
import lk.lankacare.medichannel.security.CurrentUser;
import lk.lankacare.medichannel.service.ChatService;
import lk.lankacare.medichannel.service.ConsultationService;

@RestController
@RequestMapping("/api/consultations")
@PreAuthorize("isAuthenticated()")
public class ConsultationController {

    private final ConsultationService consultationService;
    private final ChatService chatService;

    public ConsultationController(ConsultationService consultationService, ChatService chatService) {
        this.consultationService = consultationService;
        this.chatService = chatService;
    }

    @GetMapping("/{id}")
    public ConsultationDto get(@PathVariable Long id) {
        return consultationService.get(CurrentUser.get(), id);
    }

    @GetMapping("/by-appointment/{appointmentId}")
    public ConsultationDto getByAppointment(@PathVariable Long appointmentId) {
        return consultationService.getByAppointment(CurrentUser.get(), appointmentId);
    }

    @GetMapping("/{id}/messages")
    public PageResponse<ChatMessageDto> messages(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "50") @Min(1) @Max(100) int size) {
        return chatService.history(CurrentUser.get(), id, page, size);
    }
}
