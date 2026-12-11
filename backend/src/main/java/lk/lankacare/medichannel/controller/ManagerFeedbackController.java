package lk.lankacare.medichannel.controller;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.feedback.FeedbackStatusRequest;
import lk.lankacare.medichannel.dto.feedback.ManagerFeedbackDto;
import lk.lankacare.medichannel.entity.enums.FeedbackStatus;
import lk.lankacare.medichannel.security.CurrentUser;
import lk.lankacare.medichannel.service.FeedbackService;

@RestController
@RequestMapping("/api/manager/feedback")
@PreAuthorize("hasRole('MANAGER')")
public class ManagerFeedbackController {

    private final FeedbackService feedbackService;

    public ManagerFeedbackController(FeedbackService feedbackService) {
        this.feedbackService = feedbackService;
    }

    @GetMapping
    public PageResponse<ManagerFeedbackDto> list(@RequestParam(required = false) FeedbackStatus status,
                                                 @RequestParam(defaultValue = "0") int page,
                                                 @RequestParam(defaultValue = "20") int size) {
        return feedbackService.managerList(status, PageRequest.of(Math.max(0, page),
                Math.min(100, Math.max(1, size)), Sort.by("createdAt").descending()));
    }

    @PatchMapping("/{id}/status")
    public ManagerFeedbackDto moderate(@PathVariable Long id,
                                       @Valid @RequestBody FeedbackStatusRequest request) {
        return feedbackService.moderate(id, request, CurrentUser.get());
    }
}
