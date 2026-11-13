package com.sims.progress;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface LecturerCommentRepository extends JpaRepository<LecturerComment, Long> {

    List<LecturerComment> findByProgressUpdateIdOrderByCreatedAtAscIdAsc(Long progressUpdateId);

    List<LecturerComment> findByProgressUpdateIdIn(Collection<Long> progressUpdateIds);
}
