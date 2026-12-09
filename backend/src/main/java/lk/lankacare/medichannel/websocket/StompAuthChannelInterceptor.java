package lk.lankacare.medichannel.websocket;

import java.security.Principal;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.stereotype.Component;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.repository.UserRepository;
import lk.lankacare.medichannel.security.AuthUser;
import lk.lankacare.medichannel.security.JwtService;

/**
 * Authenticates STOMP CONNECT frames using short-lived ws tickets and authorises every
 * SUBSCRIBE and SEND frame on the server.
 */
@Component
public class StompAuthChannelInterceptor implements ChannelInterceptor {

    private static final Logger log = LoggerFactory.getLogger(StompAuthChannelInterceptor.class);

    private static final String BEARER = "Bearer ";
    private static final String USER_NOTIFICATIONS_DEST = "/user/queue/notifications";
    private static final String USER_ERRORS_DEST = "/user/queue/errors";

    private static final Pattern AVAILABILITY_TOPIC = Pattern.compile("^/topic/sessions/(\\d+)/availability$");
    private static final Pattern QUEUE_TOPIC = Pattern.compile("^/topic/sessions/(\\d+)/queue$");
    private static final Pattern CONSULTATION_TOPIC = Pattern.compile("^/topic/consultations/(\\d+)$");
    private static final Pattern CONSULTATION_SEND = Pattern.compile("^/app/consultations/(\\d+)/(send|typing)$");

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final RealtimeAccessService accessService;

    public StompAuthChannelInterceptor(JwtService jwtService,
                                       UserRepository userRepository,
                                       RealtimeAccessService accessService) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.accessService = accessService;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }

        StompCommand command = accessor.getCommand();
        if (command == StompCommand.CONNECT) {
            authenticateConnect(accessor);
        } else if (command == StompCommand.SUBSCRIBE) {
            authorizeSubscribe(accessor);
        } else if (command == StompCommand.SEND) {
            authorizeSend(accessor);
        }
        return message;
    }

    private void authenticateConnect(StompHeaderAccessor accessor) {
        String header = accessor.getFirstNativeHeader("Authorization");
        if (header == null) {
            header = accessor.getFirstNativeHeader("authorization");
        }
        if (header == null || header.isBlank()) {
            // No ticket: connect as an anonymous guest (availability topics only).
            return;
        }
        if (!header.startsWith(BEARER)) {
            deny(StompCommand.CONNECT, "connect", null);
        }

        String token = header.substring(BEARER.length()).trim();
        if (token.isEmpty()) {
            deny(StompCommand.CONNECT, "connect", null);
        }

        Claims claims;
        try {
            claims = jwtService.parseWsTicket(token);
        } catch (JwtException | IllegalArgumentException ex) {
            deny(StompCommand.CONNECT, "connect", null);
            return;
        }

        Long userId = parsePositiveId(claims.getSubject());
        if (userId == null) {
            deny(StompCommand.CONNECT, "connect", null);
            return;
        }

        Optional<User> found = userRepository.findById(userId);
        if (found.isEmpty() || !found.get().isActive()) {
            deny(StompCommand.CONNECT, "connect", userId);
            return;
        }

        User user = found.get();
        accessor.setUser(new AuthUser(user.getId(), user.getRole(), user.isMustChangePassword()));
    }

    private void authorizeSubscribe(StompHeaderAccessor accessor) {
        String destination = accessor.getDestination();
        AuthUser user = extractAuthUser(accessor.getUser());
        if (destination == null || destination.isBlank()) {
            deny(StompCommand.SUBSCRIBE, "missing", userIdOf(user));
            return;
        }

        Matcher availability = AVAILABILITY_TOPIC.matcher(destination);
        if (availability.matches()) {
            if (parsePositiveId(availability.group(1)) == null) {
                deny(StompCommand.SUBSCRIBE, "/topic/sessions/{id}/availability", userIdOf(user));
            }
            return;
        }

        Matcher queue = QUEUE_TOPIC.matcher(destination);
        if (queue.matches()) {
            Long sessionId = parsePositiveId(queue.group(1));
            if (sessionId == null || !accessService.canSubscribeQueue(user, sessionId)) {
                deny(StompCommand.SUBSCRIBE, "/topic/sessions/{id}/queue", userIdOf(user));
            }
            return;
        }

        Matcher consultation = CONSULTATION_TOPIC.matcher(destination);
        if (consultation.matches()) {
            Long consultationId = parsePositiveId(consultation.group(1));
            if (consultationId == null || !accessService.isConsultationParticipant(user, consultationId)) {
                deny(StompCommand.SUBSCRIBE, "/topic/consultations/{id}", userIdOf(user));
            }
            return;
        }

        if (USER_NOTIFICATIONS_DEST.equals(destination) || USER_ERRORS_DEST.equals(destination)) {
            if (user == null) {
                deny(StompCommand.SUBSCRIBE, destination, null);
            }
            return;
        }

        deny(StompCommand.SUBSCRIBE, "unmatched", userIdOf(user));
    }

    private void authorizeSend(StompHeaderAccessor accessor) {
        String destination = accessor.getDestination();
        AuthUser user = extractAuthUser(accessor.getUser());
        if (destination == null || destination.isBlank()) {
            deny(StompCommand.SEND, "missing", userIdOf(user));
            return;
        }

        Matcher sendMatch = CONSULTATION_SEND.matcher(destination);
        if (sendMatch.matches()) {
            Long consultationId = parsePositiveId(sendMatch.group(1));
            String action = sendMatch.group(2);
            if (consultationId == null || !accessService.isConsultationParticipant(user, consultationId)) {
                deny(StompCommand.SEND, "/app/consultations/{id}/" + action, userIdOf(user));
            }
            return;
        }

        deny(StompCommand.SEND, "unmatched", userIdOf(user));
    }

    private static AuthUser extractAuthUser(Principal principal) {
        return principal instanceof AuthUser authUser ? authUser : null;
    }

    private static Long userIdOf(AuthUser user) {
        return user != null ? user.id() : null;
    }

    private static Long parsePositiveId(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            long value = Long.parseLong(raw);
            return value > 0 ? value : null;
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private void deny(StompCommand command, String destinationPattern, Long userId) {
        log.warn("STOMP {} denied pattern={} userId={}", command, destinationPattern,
                userId != null ? userId : "anonymous");
        throw new MessageDeliveryException("Forbidden");
    }
}
