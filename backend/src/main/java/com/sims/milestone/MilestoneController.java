package com.sims.milestone;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.LocalDate;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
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

/** M12: S-06 milestones and completion (FR-38, FR-39, FR-76), L-03 tailoring (FR-37), K-07 template (FR-36). */
@RestController
public class MilestoneController {

    private static final String API = SecurityConfig.API;

    private final MilestoneService milestones;

    public MilestoneController(MilestoneService milestones) {
        this.milestones = milestones;
    }

    @GetMapping(API + "/placements/{id}/milestones")
    MilestoneService.Listing list(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id) {
        return milestones.list(user, id);
    }

    /** Multipart: {@code version}, optional {@code evidenceText}, optional {@code file} (PA-29). */
    @PostMapping(path = API + "/milestones/{id}/complete", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    MilestoneService.View complete(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id,
            @RequestParam(required = false) Long version, @RequestParam(required = false) String evidenceText,
            @RequestPart(name = "file", required = false) MultipartFile file) {
        boolean hasFile = file != null && !(file.isEmpty() && (file.getOriginalFilename() == null || file.getOriginalFilename().isBlank()));
        return milestones.complete(user, id, version, evidenceText, hasFile ? file.getOriginalFilename() : null,
                hasFile ? bytes(file) : null);
    }

    @PostMapping(API + "/placements/{id}/milestones")
    @ResponseStatus(HttpStatus.CREATED)
    MilestoneService.View add(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @RequestBody MilestoneBody body) {
        return milestones.add(user, id, body.title(), body.description(), body.dueDate());
    }

    @PutMapping(API + "/milestones/{id}")
    MilestoneService.View edit(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @RequestBody MilestoneBody body) {
        return milestones.edit(user, id, body.version(), body.title(), body.description(), body.dueDate());
    }

    @DeleteMapping(API + "/milestones/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remove(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @RequestParam(required = false) Long version) {
        milestones.remove(user, id, version);
    }

    @GetMapping(API + "/milestone-template/items")
    List<MilestoneService.TemplateView> template(@AuthenticationPrincipal SimsUserDetails user) {
        return milestones.templateItems(user);
    }

    @PostMapping(API + "/milestone-template/items")
    @ResponseStatus(HttpStatus.CREATED)
    MilestoneService.TemplateView addItem(@AuthenticationPrincipal SimsUserDetails user, @RequestBody TemplateBody body) {
        return milestones.addTemplateItem(user, body.title(), body.description(), body.dueOffsetDays());
    }

    @PutMapping(API + "/milestone-template/items/{id}")
    MilestoneService.TemplateView editItem(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @RequestBody TemplateBody body) {
        return milestones.editTemplateItem(user, id, body.version(), body.title(), body.description(), body.dueOffsetDays());
    }

    @DeleteMapping(API + "/milestone-template/items/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void removeItem(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @RequestParam(required = false) Long version) {
        milestones.removeTemplateItem(user, id, version);
    }

    private static byte[] bytes(MultipartFile file) {
        try {
            return file.getBytes();
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }

    record MilestoneBody(String title, String description, LocalDate dueDate, Long version) { }
    record TemplateBody(String title, String description, Integer dueOffsetDays, Long version) { }
}
