package com.sims.placement;

/**
 * Internship status (SRS section 3.1). UI labels: Đã duyệt · chưa bắt đầu, Đang thực tập, Hoàn thành, Đã hủy.
 * Cancelled placements no longer count for BR2 or for the posting's slots (FR-32).
 */
public enum PlacementStatus {
    APPROVED,
    IN_PROGRESS,
    COMPLETED,
    CANCELLED
}
