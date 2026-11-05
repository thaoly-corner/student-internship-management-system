package com.sims.application;

/** Application status (SRS section 4). UI labels: Chờ xét duyệt, Đã duyệt, Bị từ chối, Đã rút (COMPONENT-INVENTORY §1). */
public enum ApplicationStatus {
    PENDING,
    APPROVED,
    REJECTED,
    WITHDRAWN
}
