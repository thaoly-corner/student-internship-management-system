package com.sims.finalreport;

import java.io.IOException;
import java.io.UncheckedIOException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import com.sims.security.SecurityConfig;
import com.sims.security.SimsUserDetails;

@RestController
@RequestMapping(SecurityConfig.API + "/placements/{id}/final-reports")
public class FinalReportController {
    private final FinalReportService reports;
    public FinalReportController(FinalReportService reports) { this.reports = reports; }
    @GetMapping
    FinalReportService.Listing list(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id) {
        return reports.list(user, id);
    }
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    FinalReportService.View submit(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id,
            @RequestPart(name = "file", required = false) MultipartFile file) {
        try { return reports.submit(user, id, file == null ? null : file.getOriginalFilename(), file == null ? null : file.getBytes()); }
        catch (IOException ex) { throw new UncheckedIOException(ex); }
    }
}
