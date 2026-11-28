package com.sims.evaluation;

import java.math.BigDecimal;
import jakarta.persistence.*;

@Entity
@Table(name = "evaluation_score")
public class EvaluationScore {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "evaluation_id", nullable = false) private Long evaluationId;
    @Column(name = "criterion_id", nullable = false) private Long criterionId;
    @Column(precision = 3, scale = 1) private BigDecimal score;
    private String comment;
    protected EvaluationScore() { }
    EvaluationScore(Long evaluationId, Long criterionId, BigDecimal score, String comment) {
        this.evaluationId = evaluationId; this.criterionId = criterionId; this.score = score; this.comment = comment;
    }
    public Long getCriterionId() { return criterionId; }
    public BigDecimal getScore() { return score; }
    public String getComment() { return comment; }
}
