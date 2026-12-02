package lk.lankacare.medichannel.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import lk.lankacare.medichannel.entity.Notice;
import lk.lankacare.medichannel.entity.enums.NoticeStatus;

public interface NoticeRepository extends JpaRepository<Notice, Long> {

    Page<Notice> findByStatusOrderByPublishedAtDesc(NoticeStatus status, Pageable pageable);
}
