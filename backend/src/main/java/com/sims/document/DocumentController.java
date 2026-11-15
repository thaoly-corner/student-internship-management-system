package com.sims.document;

import java.io.IOException;
import java.io.UncheckedIOException;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.sims.security.SecurityConfig;
import com.sims.security.SimsUserDetails;

/** M11: S-08 "Tài liệu liên quan" (FR-45) and the staff read of the same list (FR-46). */
@RestController
public class DocumentController {

    private final DocumentService documents;

    public DocumentController(DocumentService documents) {
        this.documents = documents;
    }

    @GetMapping(SecurityConfig.API + "/placements/{id}/documents")
    DocumentService.Listing list(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id) {
        return documents.list(user, id);
    }

    /** Multipart: {@code documentTitle} and {@code file}. Missing parts become field errors, not a 400. */
    @PostMapping(path = SecurityConfig.API + "/placements/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    DocumentService.View upload(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id,
            @RequestParam(name = "documentTitle", required = false) String title,
            @RequestPart(name = "file", required = false) MultipartFile file) {
        return documents.upload(user, id, title, file == null ? null : file.getOriginalFilename(), bytes(file));
    }

    @DeleteMapping(SecurityConfig.API + "/documents/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id) {
        documents.delete(user, id);
    }

    private static byte[] bytes(MultipartFile file) {
        if (file == null) return null;
        try {
            return file.getBytes();
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }
}
