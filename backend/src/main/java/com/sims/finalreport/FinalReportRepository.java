package com.sims.finalreport;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FinalReportRepository extends JpaRepository<FinalReport, Long> {
    List<FinalReport> findByPlacementIdOrderByVersionDesc(Long placementId);
    Optional<FinalReport> findFirstByPlacementIdOrderByVersionDesc(Long placementId);
    Optional<FinalReport> findByStoredFileId(Long storedFileId);
}
