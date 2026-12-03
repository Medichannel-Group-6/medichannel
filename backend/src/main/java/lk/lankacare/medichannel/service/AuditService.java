package lk.lankacare.medichannel.service;

import java.time.LocalDate;
import java.time.OffsetDateTime;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import lk.lankacare.medichannel.common.exception.BadRequestException;
import lk.lankacare.medichannel.common.response.PageResponse;
import lk.lankacare.medichannel.common.util.ClientIp;
import lk.lankacare.medichannel.common.util.TimeUtil;
import lk.lankacare.medichannel.dto.admin.AuditLogDto;
import lk.lankacare.medichannel.entity.AuditLog;
import lk.lankacare.medichannel.entity.enums.AuditAction;
import lk.lankacare.medichannel.entity.enums.Role;
import lk.lankacare.medichannel.repository.AuditLogRepository;

/**
 * Append-only security audit trail. details must never contain personal or medical data:
 * ids, roles, actions and counts only.
 */
@Service
public class AuditService {

    private static final Logger log = LoggerFactory.getLogger(AuditService.class);
    private static final int MAX_DETAILS = 255;
    private static final int MAX_PAGE_SIZE = 100;

    private final AuditLogRepository auditLogRepository;
    private final TransactionTemplate requiresNew;

    public AuditService(AuditLogRepository auditLogRepository, PlatformTransactionManager transactionManager) {
        this.auditLogRepository = auditLogRepository;
        this.requiresNew = new TransactionTemplate(transactionManager);
        this.requiresNew.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    /**
     * Records one entry in its own (REQUIRES_NEW) transaction. Called inside a transaction, the
     * write waits until that transaction commits: the entry then only describes things that
     * really happened, and a row it points at (a newly registered user, say) is already
     * committed, so the foreign key check cannot wait on the caller's open transaction.
     * A failure is logged and swallowed, so auditing can never block a login or other action.
     */
    public void record(AuditAction action, Long actorId, Role actorRole, String targetType, Long targetId,
                       String details) {
        AuditLog entry = new AuditLog(actorId, actorRole, action, targetType, targetId, currentIp(),
                truncate(details));
        if (TransactionSynchronizationManager.isActualTransactionActive()
                && TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    write(entry);
                }
            });
        } else {
            write(entry);
        }
    }

    /** Newest first. from and to are whole days in Asia/Colombo, both inclusive. */
    @Transactional(readOnly = true)
    public PageResponse<AuditLogDto> search(AuditAction action, LocalDate from, LocalDate to, int page, int size) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new BadRequestException("The start date must be on or before the end date.");
        }
        OffsetDateTime fromTime = from == null ? null : from.atStartOfDay(TimeUtil.COLOMBO).toOffsetDateTime();
        OffsetDateTime toTime = to == null ? null : to.plusDays(1).atStartOfDay(TimeUtil.COLOMBO).toOffsetDateTime();
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE));
        return PageResponse.of(auditLogRepository.search(action, fromTime, toTime, pageable), AuditLogDto::from);
    }

    private void write(AuditLog entry) {
        try {
            requiresNew.executeWithoutResult(status -> auditLogRepository.save(entry));
        } catch (RuntimeException ex) {
            // Only the action and exception type: the message could quote request data.
            log.warn("Audit entry could not be saved action={} error={}", entry.getAction(),
                    ex.getClass().getSimpleName());
        }
    }

    private static String currentIp() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes) {
            return ClientIp.from(attributes.getRequest());
        }
        return null;
    }

    private static String truncate(String details) {
        if (details == null) {
            return null;
        }
        return details.length() > MAX_DETAILS ? details.substring(0, MAX_DETAILS) : details;
    }
}
