package com.sims.audit;

import java.time.Clock;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * Writes the audit trail (FR-69, NFR-10). MANDATORY propagation: an audit row can only be written inside the
 * transaction of the change it records, so the two commit or roll back together.
 */
@Service
public class AuditService {

    private final AuditLogRepository repository;
    private final ObjectMapper json;
    private final Clock clock;

    public AuditService(AuditLogRepository repository, ObjectMapper json, Clock clock) {
        this.repository = repository;
        this.json = json;
        this.clock = clock;
    }

    /**
     * @param actorId the acting user, or null for the system (shown as "Hệ thống")
     * @param oldValue / newValue any JSON-serializable snapshot of what changed, or null
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public AuditLog record(Long actorId, String action, String entityType, Long entityId, String reason,
            Object oldValue, Object newValue) {
        return repository.save(new AuditLog(clock.instant(), actorId, action, entityType, entityId, reason,
                toJson(oldValue), toJson(newValue)));
    }

    @Transactional(readOnly = true)
    public List<AuditLog> history(String entityType, Long entityId) {
        return repository.findByEntityTypeAndEntityIdOrderByAtDescIdDesc(entityType, entityId);
    }

    private String toJson(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return json.writeValueAsString(value);
        } catch (JsonProcessingException ex) {
            throw new IllegalArgumentException("Audit value is not serializable", ex);
        }
    }
}
