package lk.lankacare.medichannel.service;

import java.time.Clock;
import java.time.OffsetDateTime;
import org.springframework.data.domain.Example;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.notice.NoticeDto;
import lk.lankacare.medichannel.dto.notice.NoticeRequest;
import lk.lankacare.medichannel.entity.Notice;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.NoticeStatus;
import lk.lankacare.medichannel.repository.NoticeRepository;
import lk.lankacare.medichannel.repository.UserRepository;
import lk.lankacare.medichannel.security.CurrentUser;

/** Manages plain-text hospital notices and their publication lifecycle. */
@Service
public class NoticeService {

    private final NoticeRepository noticeRepository;
    private final UserRepository userRepository;
    private final Clock clock;

    public NoticeService(
            NoticeRepository noticeRepository,
            UserRepository userRepository,
            Clock clock) {
        this.noticeRepository = noticeRepository;
        this.userRepository = userRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public PageResponse<NoticeDto> publicList(int page, int size) {
        Page<Notice> notices = noticeRepository.findByStatusOrderByPublishedAtDesc(
                NoticeStatus.PUBLISHED, PageRequest.of(page, size));
        return PageResponse.of(notices, NoticeService::toDto);
    }

    @Transactional(readOnly = true)
    public PageResponse<NoticeDto> managerList(NoticeStatus status, int page, int size) {
        PageRequest pageable = PageRequest.of(
                page,
                size,
                Sort.by(Sort.Direction.DESC, "updatedAt")
                        .and(Sort.by(Sort.Direction.DESC, "id")));
        Page<Notice> notices;
        if (status == null) {
            notices = noticeRepository.findAll(pageable);
        } else {
            Notice probe = new Notice(null, null, null);
            probe.setStatus(status);
            notices = noticeRepository.findAll(Example.of(probe), pageable);
        }
        return PageResponse.of(notices, NoticeService::toDto);
    }

    @Transactional
    public NoticeDto create(NoticeRequest request) {
        User createdBy = userRepository.findById(CurrentUser.get().id())
                .orElseThrow(NotFoundException::new);
        Notice notice = new Notice(request.title(), request.body(), createdBy);
        return toDto(noticeRepository.saveAndFlush(notice));
    }

    @Transactional
    public NoticeDto update(Long noticeId, NoticeRequest request) {
        Notice notice = noticeRepository.findById(noticeId)
                .orElseThrow(NotFoundException::new);
        notice.setTitle(request.title());
        notice.setBody(request.body());
        noticeRepository.flush();
        return toDto(notice);
    }

    @Transactional
    public NoticeDto changeStatus(Long noticeId, NoticeStatus status) {
        Notice notice = noticeRepository.findById(noticeId)
                .orElseThrow(NotFoundException::new);
        if (notice.getStatus() == NoticeStatus.DRAFT && status == NoticeStatus.PUBLISHED) {
            notice.setPublishedAt(OffsetDateTime.now(clock));
        } else if (notice.getStatus() != NoticeStatus.PUBLISHED
                || status != NoticeStatus.ARCHIVED) {
            throw new ConflictException(ErrorCode.INVALID_STATUS_TRANSITION);
        }

        notice.setStatus(status);
        noticeRepository.flush();
        return toDto(notice);
    }

    private static NoticeDto toDto(Notice notice) {
        return new NoticeDto(
                notice.getId(),
                notice.getTitle(),
                notice.getBody(),
                notice.getStatus(),
                notice.getPublishedAt(),
                notice.getUpdatedAt());
    }
}
