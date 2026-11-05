package com.sims.evaluation;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface EvaluationCriterionRepository extends JpaRepository<EvaluationCriterion, Long> {

    List<EvaluationCriterion> findByTypeAndActiveTrueOrderBySortOrderAsc(EvaluationType type);
}
