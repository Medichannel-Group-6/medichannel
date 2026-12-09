package lk.lankacare.medichannel.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.notice.NoticeDto;
import lk.lankacare.medichannel.dto.notice.NoticeRequest;
import lk.lankacare.medichannel.dto.notice.NoticeStatusRequest;
import lk.lankacare.medichannel.entity.enums.NoticeStatus;
import lk.lankacare.medichannel.service.NoticeService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Manager endpoints for maintaining and publishing hospital notices. */
@RestController
@RequestMapping("/api/manager/notices")
@PreAuthorize("hasRole('MANAGER')")
@Validated
public class ManagerNoticeController {

    private final NoticeService noticeService;

    public ManagerNoticeController(NoticeService noticeService) {
        this.noticeService = noticeService;
    }

    @GetMapping
    public PageResponse<NoticeDto> list(
            @RequestParam(required = false) NoticeStatus status,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return noticeService.managerList(status, page, size);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public NoticeDto create(@Valid @RequestBody NoticeRequest request) {
        return noticeService.create(request);
    }

    @PutMapping("/{id}")
    public NoticeDto update(
            @PathVariable @Positive Long id,
            @Valid @RequestBody NoticeRequest request) {
        return noticeService.update(id, request);
    }

    @PatchMapping("/{id}/status")
    public NoticeDto changeStatus(
            @PathVariable @Positive Long id,
            @Valid @RequestBody NoticeStatusRequest request) {
        return noticeService.changeStatus(id, request.status());
    }
}
