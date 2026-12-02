package lk.lankacare.medichannel.service;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import lk.lankacare.medichannel.entity.enums.AuditAction;
import lk.lankacare.medichannel.event.SessionCancelledEvent;
import lk.lankacare.medichannel.security.AuthUser;
import lk.lankacare.medichannel.security.CurrentUser;

/**
 * Turns domain events into audit entries. Synchronous on purpose: it runs on the request thread,
 * so the manager who cancelled the session is still available from CurrentUser.
 */
@Component
public class AuditEventListener {

    private final AuditService auditService;

    public AuditEventListener(AuditService auditService) {
        this.auditService = auditService;
    }

    @EventListener
    public void onSessionCancelled(SessionCancelledEvent event) {
        AuthUser actor = CurrentUser.find().orElse(null);
        int count = event.cancelledAppointmentIds() == null ? 0 : event.cancelledAppointmentIds().size();
        auditService.record(AuditAction.SESSION_CANCELLED,
                actor == null ? null : actor.id(),
                actor == null ? null : actor.role(),
                "SESSION", event.sessionId(),
                count + (count == 1 ? " appointment cancelled" : " appointments cancelled"));
    }
}
