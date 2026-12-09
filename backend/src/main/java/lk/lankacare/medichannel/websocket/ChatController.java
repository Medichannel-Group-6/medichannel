package lk.lankacare.medichannel.websocket;

import java.security.Principal;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageExceptionHandler;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.annotation.SendToUser;
import org.springframework.stereotype.Controller;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import lk.lankacare.medichannel.common.exception.ApiException;
import lk.lankacare.medichannel.common.exception.ForbiddenException;
import lk.lankacare.medichannel.common.util.TimeUtil;
import lk.lankacare.medichannel.dto.chat.ChatEventDto;
import lk.lankacare.medichannel.dto.chat.ChatSendRequest;
import lk.lankacare.medichannel.dto.chat.TypingRequest;
import lk.lankacare.medichannel.event.ConsultationEndedEvent;
import lk.lankacare.medichannel.security.AuthUser;
import lk.lankacare.medichannel.service.ChatService;

/** STOMP message endpoints for online consultation chat and typing indicators (RT-03). */
@Controller
public class ChatController {

    private static final Logger log = LoggerFactory.getLogger(ChatController.class);

    private final ChatService chatService;
    private final SimpMessagingTemplate messagingTemplate;
    private final Clock clock;

    public ChatController(ChatService chatService, SimpMessagingTemplate messagingTemplate, Clock clock) {
        this.chatService = chatService;
        this.messagingTemplate = messagingTemplate;
        this.clock = clock;
    }

    @MessageMapping("/consultations/{id}/send")
    public void send(@DestinationVariable Long id, @Payload ChatSendRequest request, Principal principal) {
        AuthUser user = requireAuthUser(principal);
        ChatEventDto event = chatService.sendMessage(user, id, request == null ? null : request.content());
        messagingTemplate.convertAndSend("/topic/consultations/" + id, event);
    }

    @MessageMapping("/consultations/{id}/typing")
    public void typing(@DestinationVariable Long id, @Payload TypingRequest request, Principal principal) {
        AuthUser user = requireAuthUser(principal);
        ChatEventDto event = chatService.createTypingEvent(user, id, request != null && request.typing());
        messagingTemplate.convertAndSend("/topic/consultations/" + id, event);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onConsultationEnded(ConsultationEndedEvent event) {
        OffsetDateTime now = ZonedDateTime.now(clock)
                .withZoneSameInstant(TimeUtil.COLOMBO)
                .toOffsetDateTime();
        try {
            messagingTemplate.convertAndSend(
                    "/topic/consultations/" + event.consultationId(),
                    ChatEventDto.ended(event.consultationId(), now));
        } catch (RuntimeException ex) {
            log.warn("STOMP consultation-ended broadcast failed consultationId={} error={}",
                    event.consultationId(), ex.getClass().getSimpleName());
        }
    }

    @MessageExceptionHandler(ApiException.class)
    @SendToUser("/queue/errors")
    public WsErrorPayload handleApiException(ApiException ex) {
        return new WsErrorPayload(ex.getCode().name(), ex.getMessage());
    }

    @MessageExceptionHandler(Exception.class)
    @SendToUser("/queue/errors")
    public WsErrorPayload handleUnexpected(Exception ex) {
        log.warn("STOMP chat error type={}", ex.getClass().getSimpleName());
        return new WsErrorPayload("INTERNAL_ERROR", "Message could not be processed.");
    }

    private static AuthUser requireAuthUser(Principal principal) {
        if (principal instanceof AuthUser authUser) {
            return authUser;
        }
        throw new ForbiddenException();
    }

    public record WsErrorPayload(String code, String message) {
    }
}
