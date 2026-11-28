package com.sims.evaluation;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
public interface EvaluationSubmissionCriterionRepository extends JpaRepository<EvaluationSubmissionCriterion, Long> {
    List<EvaluationSubmissionCriterion> findByEvaluationIdAndSubmissionRevisionOrderBySortOrderAscIdAsc(Long evaluationId, int revision);
}
