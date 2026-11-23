package com.sims.evaluation;
import jakarta.persistence.*;
@Entity
@Table(name = "evaluation_submission_criterion")
public class EvaluationSubmissionCriterion {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "evaluation_id", nullable = false) private Long evaluationId;
    @Column(name = "criterion_id", nullable = false) private Long criterionId;
    @Column(name = "submission_revision", nullable = false) private int submissionRevision;
    @Column(nullable = false, length = 40) private String code;
    @Column(name = "label_vi", nullable = false, length = 200) private String label;
    @Column(name = "sort_order", nullable = false) private int sortOrder;
    protected EvaluationSubmissionCriterion() { }
    EvaluationSubmissionCriterion(Long evaluationId, int revision, EvaluationCriterion criterion) {
        this.evaluationId = evaluationId; this.submissionRevision = revision; this.criterionId = criterion.getId(); this.code = criterion.getCode();
        this.label = criterion.getLabelVi(); this.sortOrder = criterion.getSortOrder();
    }
    public Long getCriterionId() { return criterionId; }
    public String getCode() { return code; }
    public String getLabel() { return label; }
}
