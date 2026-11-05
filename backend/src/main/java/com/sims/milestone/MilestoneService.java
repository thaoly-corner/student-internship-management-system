package com.sims.milestone;

import java.time.LocalDate;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Milestones. M08 delivers the copy at placement creation (FR-35, A9); the rest of the module is M12. */
@Service
public class MilestoneService {

    private final MilestoneTemplateItemRepository template;
    private final MilestoneRepository milestones;

    public MilestoneService(MilestoneTemplateItemRepository template, MilestoneRepository milestones) {
        this.template = template;
        this.milestones = milestones;
    }

    /**
     * Copies the current template into a new placement, in the creating transaction (FR-35). Template edits made
     * later do not reach this copy (PA-33).
     * @return how many milestones were copied
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public int copyTemplate(Long placementId, LocalDate placementStart) {
        List<Milestone> copies = template.findAllByOrderBySortOrderAsc().stream()
                .map(item -> Milestone.fromTemplate(placementId, item, placementStart))
                .toList();
        milestones.saveAll(copies);
        return copies.size();
    }

    @Transactional(readOnly = true)
    public List<Milestone> forPlacement(Long placementId) {
        return milestones.findByPlacementIdOrderBySortOrderAscIdAsc(placementId);
    }
}
