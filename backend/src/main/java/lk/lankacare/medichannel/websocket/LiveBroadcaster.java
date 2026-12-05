package lk.lankacare.medichannel.websocket;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;
import java.util.EnumSet;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import lk.lankacare.medichannel.common.util.TimeUtil;
import lk.lankacare.medichannel.dto.realtime.AvailabilityMessage;
import lk.lankacare.medichannel.dto.realtime.QueueMessage;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.event.AppointmentBookedEvent;
import lk.lankacare.medichannel.event.AppointmentCancelledEvent;
import lk.lankacare.medichannel.event.QueueAdvancedEvent;
import lk.lankacare.medichannel.event.SessionCancelledEvent;
import lk.lankacare.medichannel.event.SessionDelayedEvent;
import lk.lankacare.medichannel.event.SessionStatusChangedEvent;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.SessionRepository;

/**
 * Broadcasts live availability (RT-02) and queue updates (RT-01) over STOMP strictly after the
 * triggering database transaction commits, so subscribers never observe rolled-back state.
 */
@Component
public class LiveBroadcaster {

    private static final Logger log = LoggerFactory.getLogger(LiveBroadcaster.class);
    private static final Set<AppointmentStatus> ACTIVE_STATUSES =
            EnumSet.complementOf(EnumSet.of(AppointmentStatus.CANCELLED));

    private final SessionRepository sessionRepository;
    private final AppointmentRepository appointmentRepository;
    private final SimpMessagingTemplate messagingTemplate;
    private final Clock clock;

    public LiveBroadcaster(SessionRepository sessionRepository,
                           AppointmentRepository appointmentRepository,
                           SimpMessagingTemplate messagingTemplate,
                           Clock clock) {
        this.sessionRepository = sessionRepository;
        this.appointmentRepository = appointmentRepository;
        this.messagingTemplate = messagingTemplate;
        this.clock = clock;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public void onAppointmentBooked(AppointmentBookedEvent event) {
        broadcastAvailability(event.sessionId());
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public void onAppointmentCancelled(AppointmentCancelledEvent event) {
        broadcastAvailability(event.sessionId());
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public void onSessionDelayed(SessionDelayedEvent event) {
        broadcastQueueAndAvailability(event.sessionId());
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public void onSessionCancelled(SessionCancelledEvent event) {
        broadcastQueueAndAvailability(event.sessionId());
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public void onSessionStatusChanged(SessionStatusChangedEvent event) {
        broadcastQueueAndAvailability(event.sessionId());
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public void onQueueAdvanced(QueueAdvancedEvent event) {
        broadcastQueueAndAvailability(event.sessionId());
    }

    private void broadcastAvailability(Long sessionId) {
        if (sessionId == null) {
            return;
        }
        sessionRepository.findById(sessionId).ifPresent(this::sendAvailability);
    }

    private void broadcastQueueAndAvailability(Long sessionId) {
        if (sessionId == null) {
            return;
        }
        sessionRepository.findById(sessionId).ifPresent(session -> {
            sendQueue(session);
            sendAvailability(session);
        });
    }

    private void sendAvailability(Session session) {
        long activeCount = appointmentRepository.countBySessionIdAndStatusIn(session.getId(), ACTIVE_STATUSES);
        AvailabilityMessage payload = new AvailabilityMessage(
                session.getId(),
                session.numbersLeft(),
                activeCount,
                session.getMaxPatients(),
                session.getLastIssuedNumber(),
                session.getStatus());
        sendSafely("/topic/sessions/" + session.getId() + "/availability", payload, session.getId(), "availability");
    }

    private void sendQueue(Session session) {
        OffsetDateTime updatedAt = ZonedDateTime.now(clock)
                .withZoneSameInstant(TimeUtil.COLOMBO)
                .toOffsetDateTime();
        QueueMessage payload = new QueueMessage(
                session.getId(),
                session.getStatus(),
                session.getNowServingNumber(),
                session.getDelayMinutes(),
                updatedAt);
        sendSafely("/topic/sessions/" + session.getId() + "/queue", payload, session.getId(), "queue");
    }

    private void sendSafely(String destination, Object payload, Long sessionId, String topic) {
        try {
            messagingTemplate.convertAndSend(destination, payload);
        } catch (RuntimeException ex) {
            log.warn("STOMP broadcast failed topic={} sessionId={} error={}",
                    topic, sessionId, ex.getClass().getSimpleName());
        }
    }
}
