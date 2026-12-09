package lk.lankacare.medichannel.service;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.lankacare.medichannel.common.exception.ApiException;
import lk.lankacare.medichannel.common.exception.BadRequestException;
import lk.lankacare.medichannel.common.exception.ConflictException;
import lk.lankacare.medichannel.common.exception.ErrorCode;
import lk.lankacare.medichannel.common.exception.ForbiddenException;
import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.common.util.TimeUtil;
import lk.lankacare.medichannel.dto.chat.ChatEventDto;
import lk.lankacare.medichannel.dto.chat.ChatMessageDto;
import lk.lankacare.medichannel.entity.ChatMessage;
import lk.lankacare.medichannel.entity.Consultation;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.entity.enums.SessionType;
import lk.lankacare.medichannel.repository.ChatMessageRepository;
import lk.lankacare.medichannel.repository.ConsultationRepository;
import lk.lankacare.medichannel.repository.UserRepository;
import lk.lankacare.medichannel.security.AuthUser;

/**
 * Encrypted consultation chat persistence and validation (RT-03, BR-09).
 * Message text is stored via EncryptedStringConverter and never logged.
 */
@Service
public class ChatService {

    public static final int MAX_MESSAGE_LENGTH = 1000;
    private static final int MAX_PAGE_SIZE = 100;

    private final ConsultationRepository consultationRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final UserRepository userRepository;
    private final Clock clock;

    public ChatService(ConsultationRepository consultationRepository,
                       ChatMessageRepository chatMessageRepository,
                       UserRepository userRepository,
                       Clock clock) {
        this.consultationRepository = consultationRepository;
        this.chatMessageRepository = chatMessageRepository;
        this.userRepository = userRepository;
        this.clock = clock;
    }

    @Transactional
    public ChatEventDto sendMessage(AuthUser user, Long consultationId, String rawContent) {
        Consultation consultation = requireOpenOnlineConsultation(user, consultationId);

        String trimmed = rawContent == null ? "" : rawContent.trim();
        if (trimmed.isEmpty() || trimmed.length() > MAX_MESSAGE_LENGTH) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED,
                    "Message must be between 1 and " + MAX_MESSAGE_LENGTH + " characters.");
        }

        User sender = userRepository.findById(user.id())
                .orElseThrow(() -> new ForbiddenException());
        OffsetDateTime now = nowColombo();

        ChatMessage saved = chatMessageRepository.save(
                new ChatMessage(consultation, sender, user.role(), trimmed, now));

        return ChatEventDto.message(consultation.getId(), saved.getId(), saved.getSenderRole(),
                saved.getContent(), saved.getSentAt());
    }

    @Transactional(readOnly = true)
    public ChatEventDto createTypingEvent(AuthUser user, Long consultationId, boolean typing) {
        requireOpenOnlineConsultation(user, consultationId);
        return ChatEventDto.typing(consultationId, user.role(), typing, nowColombo());
    }

    @Transactional(readOnly = true)
    public PageResponse<ChatMessageDto> history(AuthUser user, Long consultationId, int page, int size) {
        Consultation consultation = loadParticipantConsultation(user, consultationId);
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE));
        return PageResponse.of(
                chatMessageRepository.findByConsultationIdOrderBySentAtAsc(consultation.getId(), pageable),
                ChatMessageDto::from);
    }

    private Consultation requireOpenOnlineConsultation(AuthUser user, Long consultationId) {
        Consultation consultation = loadParticipantConsultation(user, consultationId);
        if (!consultation.isOpen()) {
            throw new ConflictException(ErrorCode.CONSULTATION_CLOSED);
        }
        if (consultation.getAppointment().getSession().getSessionType() != SessionType.ONLINE) {
            throw new BadRequestException("Chat is available only for online consultations.");
        }
        return consultation;
    }

    private Consultation loadParticipantConsultation(AuthUser user, Long consultationId) {
        if (user == null || (user.role() != Role.DOCTOR && user.role() != Role.CUSTOMER)) {
            throw new ForbiddenException();
        }
        Consultation consultation = consultationRepository.findById(consultationId)
                .orElseThrow(() -> new NotFoundException("Consultation not found."));
        boolean allowed;
        if (user.role() == Role.DOCTOR) {
            allowed = consultation.getDoctor().getUser().getId().equals(user.id());
        } else {
            User patientUser = consultation.getPatient().getUser();
            allowed = patientUser != null && patientUser.getId().equals(user.id());
        }
        if (!allowed) {
            throw new ForbiddenException();
        }
        return consultation;
    }

    private OffsetDateTime nowColombo() {
        return ZonedDateTime.now(clock).withZoneSameInstant(TimeUtil.COLOMBO).toOffsetDateTime();
    }
}
