package com.sims.common.error;

import java.util.List;

/**
 * A server-side rule that fails on specific fields (for example a duplicate student ID). It becomes the same
 * 422 VALIDATION response as a Bean Validation failure, so the form shows the message under the right field.
 * Messages come from messages.properties as field.{field}.{code}.
 */
public class FieldRuleException extends RuntimeException {

    private final List<Violation> violations;

    public FieldRuleException(List<Violation> violations) {
        super("field rule violated: " + violations);
        this.violations = List.copyOf(violations);
    }

    public static FieldRuleException of(String field, String code) {
        return new FieldRuleException(List.of(new Violation(field, code)));
    }

    public List<Violation> violations() {
        return violations;
    }

    public record Violation(String field, String code) {
    }
}
