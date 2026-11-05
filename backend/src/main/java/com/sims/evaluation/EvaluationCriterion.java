package com.sims.evaluation;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * One scored criterion of an evaluation (Appendix A). The list is a TEAM PROPOSAL (OI-4, BA-07, PA-05): it is
 * stored as data, not code, so the confirmed list can replace it without a code change.
 */
@Entity
@Table(name = "evaluation_criterion")
public class EvaluationCriterion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private EvaluationType type;

    @Column(nullable = false, length = 40)
    private String code;

    @Column(name = "label_vi", nullable = false, length = 200)
    private String labelVi;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    @Column(nullable = false)
    private boolean active = true;

    protected EvaluationCriterion() {
    }

    public EvaluationCriterion(EvaluationType type, String code, String labelVi, int sortOrder) {
        this.type = type;
        this.code = code;
        this.labelVi = labelVi;
        this.sortOrder = sortOrder;
    }

    public Long getId() {
        return id;
    }

    public EvaluationType getType() {
        return type;
    }

    public String getCode() {
        return code;
    }

    public String getLabelVi() {
        return labelVi;
    }

    public int getSortOrder() {
        return sortOrder;
    }

    public boolean isActive() {
        return active;
    }
}
