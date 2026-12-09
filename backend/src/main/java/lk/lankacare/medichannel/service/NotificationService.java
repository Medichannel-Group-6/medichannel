package lk.lankacare.medichannel.service;

import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import lk.lankacare.medichannel.common.exception.ForbiddenException;
import lk.lankacare.medichannel.common.exception.NotFoundException;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.dto.notification.NotificationDto;
import lk.lankacare.medichannel.entity.Appointment;
import lk.lankacare.medichannel.entity.Notification;
import lk.lankacare.medichannel.entity.Session;
import lk.lankacare.medichannel.entity.User;
import lk.lankacare.medichannel.entity.enums.AppointmentStatus;
import lk.lankacare.medichannel.entity.enums.NotificationType;
import lk.lankacare.medichannel.entity.enums.SessionType;
import lk.lankacare.medichannel.event.ConsultationStartedEvent;
import lk.lankacare.medichannel.event.QueueAdvancedEvent;
import lk.lankacare.medichannel.event.SessionCancelledEvent;
import lk.lankacare.medichannel.event.SessionDelayedEvent;
import lk.lankacare.medichannel.repository.AppointmentRepository;
import lk.lankacare.medichannel.repository.NotificationRepository;
import lk.lankacare.medichannel.repository.SessionRepository;
import lk.lankacare.medichannel.repository.UserRepository;
import lk.lankacare.medichannel.security.AuthUser;

/**
 * Persists user notifications and pushes them privately over STOMP (/user/queue/notifications).
 * Messages never contain medical data and walk-in patients without a login account are skipped.
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    private static final int MAX_PAGE_SIZE = 100;
    private static final int MAX_TITLE_LENGTH = 100;
    private static final int MAX_MESSAGE_LENGTH = 255;
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("h:mm a", Locale.ENGLISH);
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);
    private static final List<AppointmentStatus> WAITING_STATUSES =
            List.of(AppointmentStatus.BOOKED, AppointmentStatus.ARRIVED);

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final SessionRepository sessionRepository;
    private final AppointmentRepository appointmentRepository;
    private final SimpMessagingTemplate messagingTemplate;

    public NotificationService(NotificationRepository notificationRepository,
                               UserRepository userRepository,
                               SessionRepository sessionRepository,
                               AppointmentRepository appointmentRepository,
                               SimpMessagingTemplate messagingTemplate) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
        this.sessionRepository = sessionRepository;
        this.appointmentRepository = appointmentRepository;
        this.messagingTemplate = messagingTemplate;
    }

    @Transactional
    public NotificationDto notify(Long userId, NotificationType type, String title, String message,
                                  Long sessionId, Long appointmentId) {
        if (userId == null) {
            return null;
        }
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) {
            return null;
        }

        Notification saved = notificationRepository.save(new Notification(
                user, type, truncate(title, MAX_TITLE_LENGTH), truncate(message, MAX_MESSAGE_LENGTH),
                sessionId, appointmentId));
        NotificationDto dto = NotificationDto.from(saved);

        try {
            messagingTemplate.convertAndSendToUser(String.valueOf(userId), "/queue/notifications", dto);
        } catch (RuntimeException ex) {
            log.warn("STOMP notification push failed userId={} type={} error={}",
                    userId, type, ex.getClass().getSimpleName());
        }
        return dto;
    }

    @Transactional(readOnly = true)
    public PageResponse<NotificationDto> list(AuthUser user, boolean unreadOnly, int page, int size) {
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE));
        Page<Notification> result = unreadOnly
                ? notificationRepository.findByUserIdAndIsReadFalseOrderByCreatedAtDesc(user.id(), pageable)
                : notificationRepository.findByUserIdOrderByCreatedAtDesc(user.id(), pageable);
        return PageResponse.of(result, NotificationDto::from);
    }

    @Transactional(readOnly = true)
    public long unreadCount(AuthUser user) {
        return notificationRepository.countByUserIdAndIsReadFalse(user.id());
    }

    @Transactional
    public NotificationDto markRead(AuthUser user, Long notificationId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new NotFoundException("Notification not found."));
        if (!notification.getUser().getId().equals(user.id())) {
            throw new ForbiddenException();
        }
        notification.setRead(true);
        return NotificationDto.from(notification);
    }

    @Transactional
    public void markAllRead(AuthUser user) {
        Page<Notification> unread = notificationRepository.findByUserIdAndIsReadFalseOrderByCreatedAtDesc(
                user.id(), PageRequest.of(0, 500));
        for (Notification notification : unread) {
            notification.setRead(true);
        }
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onQueueAdvanced(QueueAdvancedEvent event) {
        Session session = sessionRepository.findById(event.sessionId()).orElse(null);
        if (session == null) {
            return;
        }
        String doctorName = session.getDoctor().getFullName();

        if (event.calledAppointmentId() != null) {
            appointmentRepository.findById(event.calledAppointmentId()).ifPresent(called -> {
                Long userId = patientUserId(called);
                if (userId == null) {
                    return;
                }
                String msg = session.getSessionType() == SessionType.ONLINE
                        ? doctorName + " is calling you for number " + called.getAppointmentNumber() + "."
                        : "Please go to " + roomLabel(session) + " — " + doctorName + " is ready for number "
                        + called.getAppointmentNumber() + ".";
                notify(userId, NotificationType.CALLED, "It's your turn", msg,
                        session.getId(), called.getId());
            });
        }

        List<Appointment> waitingAhead = appointmentRepository
                .findBySessionIdAndStatusInOrderByAppointmentNumber(session.getId(), WAITING_STATUSES)
                .stream()
                .filter(a -> a.getAppointmentNumber() > event.nowServing())
                .toList();

        if (waitingAhead.size() >= 3) {
            Appointment thirdAway = waitingAhead.get(2);
            Long userId = patientUserId(thirdAway);
            if (userId != null) {
                String msg = session.getSessionType() == SessionType.ONLINE
                        ? "3 patients before you for " + doctorName + ". Please stay online."
                        : "3 patients before you. Please be near " + roomLabel(session) + ".";
                notify(userId, NotificationType.THREE_AWAY, "Your turn is close", msg,
                        session.getId(), thirdAway.getId());
            }
        }
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onSessionDelayed(SessionDelayedEvent event) {
        Session session = sessionRepository.findById(event.sessionId()).orElse(null);
        if (session == null) {
            return;
        }
        String doctorName = session.getDoctor().getFullName();
        List<Appointment> active = appointmentRepository
                .findBySessionIdAndStatusInOrderByAppointmentNumber(session.getId(), WAITING_STATUSES);

        for (Appointment appointment : active) {
            Long userId = patientUserId(appointment);
            if (userId == null) {
                continue;
            }
            String newTime = TIME_FMT.format(session.estimatedTimeFor(appointment.getAppointmentNumber()));
            String msg = doctorName + "'s session is running " + event.delayMinutes()
                    + " minutes late. Your new estimated time is " + newTime + ".";
            notify(userId, NotificationType.SESSION_DELAYED, "Session running late", msg,
                    session.getId(), appointment.getId());
        }
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onSessionCancelled(SessionCancelledEvent event) {
        Session session = sessionRepository.findById(event.sessionId()).orElse(null);
        if (session == null || event.cancelledAppointmentIds() == null) {
            return;
        }
        String doctorName = session.getDoctor().getFullName();
        String dateText = DATE_FMT.format(session.getSessionDate());

        for (Long appointmentId : event.cancelledAppointmentIds()) {
            appointmentRepository.findById(appointmentId).ifPresent(appointment -> {
                Long userId = patientUserId(appointment);
                if (userId == null) {
                    return;
                }
                String msg = doctorName + "'s session on " + dateText
                        + " was cancelled. Your appointment has been cancelled.";
                notify(userId, NotificationType.SESSION_CANCELLED, "Session cancelled", msg,
                        session.getId(), appointment.getId());
            });
        }
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onConsultationStarted(ConsultationStartedEvent event) {
        Appointment appointment = appointmentRepository.findById(event.appointmentId()).orElse(null);
        if (appointment == null) {
            return;
        }
        Session session = appointment.getSession();
        if (session.getSessionType() != SessionType.ONLINE) {
            return;
        }
        Long userId = patientUserId(appointment);
        if (userId == null) {
            return;
        }
        String msg = session.getDoctor().getFullName()
                + " has started your online consultation. Join now.";
        notify(userId, NotificationType.CONSULTATION_STARTED, "Consultation started", msg,
                session.getId(), appointment.getId());
    }

    private static Long patientUserId(Appointment appointment) {
        User user = appointment.getPatient().getUser();
        return user != null ? user.getId() : null;
    }

    private static String roomLabel(Session session) {
        return session.getRoom() != null ? "Room " + session.getRoom().getCode() : "the consultation room";
    }

    private static String truncate(String value, int max) {
        if (value == null) {
            return "";
        }
        return value.length() <= max ? value : value.substring(0, max);
    }
}
