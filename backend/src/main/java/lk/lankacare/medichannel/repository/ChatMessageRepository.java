package lk.lankacare.medichannel.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import lk.lankacare.medichannel.entity.ChatMessage;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    Page<ChatMessage> findByConsultationIdOrderBySentAtAsc(Long consultationId, Pageable pageable);
}
