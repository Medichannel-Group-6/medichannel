package lk.lankacare.medichannel.websocket;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;
import org.springframework.web.socket.messaging.SessionSubscribeEvent;
import org.springframework.web.socket.messaging.SessionUnsubscribeEvent;

import lk.lankacare.medichannel.common.util.TimeUtil;
import lk.lankacare.medichannel.dto.chat.ChatEventDto;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.security.AuthUser;

/**
 * Tracks online/offline presence for consultation rooms by STOMP subscription lifecycle.
 */
@Component
public class PresenceTracker {

    private static final Logger log = LoggerFactory.getLogger(PresenceTracker.class);
    private static final Pattern CONSULTATION_TOPIC = Pattern.compile("^/topic/consultations/(\\d+)$");

    private final Map<String, Map<String, TrackedSubscription>> sessionSubscriptions = new ConcurrentHashMap<>();
    private final SimpMessagingTemplate messagingTemplate;
    private final Clock clock;

    public PresenceTracker(SimpMessagingTemplate messagingTemplate, Clock clock) {
        this.messagingTemplate = messagingTemplate;
        this.clock = clock;
    }

    @EventListener
    public void onSubscribe(SessionSubscribeEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        String sessionId = accessor.getSessionId();
        String subscriptionId = accessor.getSubscriptionId();
        String destination = accessor.getDestination();
        if (sessionId == null || subscriptionId == null || destination == null) {
            return;
        }
        if (!(accessor.getUser() instanceof AuthUser user)) {
            return;
        }
        Matcher matcher = CONSULTATION_TOPIC.matcher(destination);
        if (!matcher.matches()) {
            return;
        }
        long consultationId = Long.parseLong(matcher.group(1));
        TrackedSubscription tracked = new TrackedSubscription(consultationId, user.role());
        sessionSubscriptions
                .computeIfAbsent(sessionId, key -> new ConcurrentHashMap<>())
                .put(subscriptionId, tracked);

        broadcastPresence(consultationId, user.role(), true);
    }

    @EventListener
    public void onUnsubscribe(SessionUnsubscribeEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        String sessionId = accessor.getSessionId();
        String subscriptionId = accessor.getSubscriptionId();
        if (sessionId == null || subscriptionId == null) {
            return;
        }
        Map<String, TrackedSubscription> subs = sessionSubscriptions.get(sessionId);
        if (subs == null) {
            return;
        }
        TrackedSubscription removed = subs.remove(subscriptionId);
        if (removed != null) {
            broadcastPresence(removed.consultationId(), removed.role(), false);
        }
        if (subs.isEmpty()) {
            sessionSubscriptions.remove(sessionId, subs);
        }
    }

    @EventListener
    public void onDisconnect(SessionDisconnectEvent event) {
        String sessionId = event.getSessionId();
        if (sessionId == null) {
            return;
        }
        Map<String, TrackedSubscription> removed = sessionSubscriptions.remove(sessionId);
        if (removed == null) {
            return;
        }
        for (TrackedSubscription tracked : removed.values()) {
            broadcastPresence(tracked.consultationId(), tracked.role(), false);
        }
    }

    private void broadcastPresence(Long consultationId, Role role, boolean online) {
        OffsetDateTime now = ZonedDateTime.now(clock)
                .withZoneSameInstant(TimeUtil.COLOMBO)
                .toOffsetDateTime();
        try {
            messagingTemplate.convertAndSend(
                    "/topic/consultations/" + consultationId,
                    ChatEventDto.presence(consultationId, role, online, now));
        } catch (RuntimeException ex) {
            log.warn("STOMP presence broadcast failed consultationId={} error={}",
                    consultationId, ex.getClass().getSimpleName());
        }
    }

    private record TrackedSubscription(Long consultationId, Role role) {
    }
}
