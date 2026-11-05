package com.sims.posting;

/** Posting status (SRS section 4). UI labels: Chờ duyệt, Đã đăng, Bị từ chối, Đã đóng (COMPONENT-INVENTORY §1). */
public enum PostingStatus {
    PENDING,
    PUBLISHED,
    REJECTED,
    CLOSED
}
