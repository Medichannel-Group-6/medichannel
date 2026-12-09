package lk.lankacare.medichannel.controller;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.notice.NoticeDto;
import lk.lankacare.medichannel.service.NoticeService;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Public, published-only hospital notice endpoints. */
@RestController
@RequestMapping("/api/public/notices")
@Validated
public class PublicNoticeController {

    private final NoticeService noticeService;

    public PublicNoticeController(NoticeService noticeService) {
        this.noticeService = noticeService;
    }

    @GetMapping
    public PageResponse<NoticeDto> list(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return noticeService.publicList(page, size);
    }
}
