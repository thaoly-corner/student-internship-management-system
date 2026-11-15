package com.sims.progress;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.sims.security.SecurityConfig;
import com.sims.security.SimsUserDetails;

/** M13: S-07 progress updates (FR-40, FR-41), X-05 detail and comments (FR-42, FR-43), L-01/L-02 awaiting list. */
@RestController
public class ProgressController {

    private static final String API = SecurityConfig.API;

    private final ProgressService progress;

    public ProgressController(ProgressService progress) {
        this.progress = progress;
    }

    @GetMapping(API + "/placements/{id}/progress-updates")
    ProgressService.Listing list(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id) {
        return progress.list(user, id);
    }

    @GetMapping(API + "/placements/{id}/reporting-weeks")
    List<ProgressService.Week> weeks(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id) {
        return progress.weeks(user, id);
    }

    @GetMapping(API + "/progress-updates/awaiting-comment")
    List<ProgressService.Awaiting> awaiting(@AuthenticationPrincipal SimsUserDetails user) {
        return progress.awaiting(user);
    }

    @GetMapping(API + "/progress-updates/{id}")
    ProgressService.Detail detail(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id) {
        return progress.detail(user, id);
    }

    /** Multipart: weekStart, completedWork, blockers, nextSteps, optional {@code files} (FR-44 each). */
    @PostMapping(path = API + "/placements/{id}/progress-updates", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    ProgressService.Detail create(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate weekStart,
            @RequestParam(required = false) String completedWork, @RequestParam(required = false) String blockers,
            @RequestParam(required = false) String nextSteps,
            @RequestPart(name = "files", required = false) List<MultipartFile> files) {
        return progress.create(user, id, weekStart, completedWork, blockers, nextSteps, uploads(files));
    }

    @PutMapping(path = API + "/progress-updates/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    ProgressService.Detail edit(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id,
            @RequestParam(required = false) Long version, @RequestParam(required = false) String completedWork,
            @RequestParam(required = false) String blockers, @RequestParam(required = false) String nextSteps,
            @RequestPart(name = "files", required = false) List<MultipartFile> files) {
        return progress.edit(user, id, version, completedWork, blockers, nextSteps, uploads(files));
    }

    @PostMapping(API + "/progress-updates/{id}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    ProgressService.Detail comment(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @RequestBody CommentBody body) {
        return progress.comment(user, id, body.text());
    }

    private static List<ProgressService.Upload> uploads(List<MultipartFile> files) {
        if (files == null) return List.of();
        return files.stream().filter(f -> f.getOriginalFilename() != null && !f.getOriginalFilename().isBlank()).map(f -> {
            try {
                return new ProgressService.Upload(f.getOriginalFilename(), f.getBytes());
            } catch (IOException ex) {
                throw new UncheckedIOException(ex);
            }
        }).toList();
    }

    record CommentBody(String text) { }
}
