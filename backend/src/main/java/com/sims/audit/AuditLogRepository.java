package com.sims.audit;

import java.util.List;

import org.springframework.data.repository.Repository;

/** Insert and read only: no update or delete methods are exposed (append-only, A7). */
public interface AuditLogRepository extends Repository<AuditLog, Long> {

    AuditLog save(AuditLog entry);

    List<AuditLog> findByEntityTypeAndEntityIdOrderByAtDescIdDesc(String entityType, Long entityId);

    long count();
}
