package lk.lankacare.medichannel.repository;

import java.time.OffsetDateTime;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import lk.lankacare.medichannel.entity.AuditLog;
import lk.lankacare.medichannel.entity.enums.AuditAction;

/** Read and insert only: rows are never updated or deleted (the database trigger refuses it). */
public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {

    /** Newest first. Every filter is optional; from is inclusive, to is exclusive. */
    @Query(value = """
            select a from AuditLog a
            where (:action is null or a.action = :action)
              and (cast(:from as OffsetDateTime) is null or a.createdAt >= :from)
              and (cast(:to as OffsetDateTime) is null or a.createdAt < :to)
            order by a.createdAt desc, a.id desc
            """,
            countQuery = """
            select count(a) from AuditLog a
            where (:action is null or a.action = :action)
              and (cast(:from as OffsetDateTime) is null or a.createdAt >= :from)
              and (cast(:to as OffsetDateTime) is null or a.createdAt < :to)
            """)
    Page<AuditLog> search(@Param("action") AuditAction action, @Param("from") OffsetDateTime from,
                          @Param("to") OffsetDateTime to, Pageable pageable);

    long countByActionAndCreatedAtAfter(AuditAction action, OffsetDateTime after);
}
