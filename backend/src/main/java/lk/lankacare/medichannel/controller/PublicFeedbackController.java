package lk.lankacare.medichannel.controller;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.feedback.PublicFeedbackDto;
import lk.lankacare.medichannel.service.FeedbackService;

@RestController
@RequestMapping("/api/public/doctors/{doctorId}/feedback")
public class PublicFeedbackController {

    private final FeedbackService feedbackService;

    public PublicFeedbackController(FeedbackService feedbackService) {
        this.feedbackService = feedbackService;
    }

    @GetMapping
    public PageResponse<PublicFeedbackDto> feedback(@PathVariable Long doctorId,
                                                    @RequestParam(defaultValue = "0") int page,
                                                    @RequestParam(defaultValue = "20") int size) {
        return feedbackService.publicForDoctor(doctorId, PageRequest.of(Math.max(0, page),
                Math.min(100, Math.max(1, size)), Sort.by("createdAt").descending()));
    }
}
