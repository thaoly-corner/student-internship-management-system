package com.sims.cancellation;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.sims.security.SecurityConfig;
import com.sims.security.SimsUserDetails;

/** M14: S-06 "Gửi yêu cầu hủy" and K-06 "Yêu cầu hủy" (FR-77, PA-27); K-01 open count (FR-65). */
@RestController
public class CancellationController {

    private static final String API = SecurityConfig.API;

    private final CancellationService cancellations;

    public CancellationController(CancellationService cancellations) {
        this.cancellations = cancellations;
    }

    @GetMapping(API + "/placements/{id}/cancellation-requests")
    CancellationService.Listing list(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id) {
        return cancellations.list(user, id);
    }

    @PostMapping(API + "/placements/{id}/cancellation-requests")
    @ResponseStatus(HttpStatus.CREATED)
    CancellationService.View request(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @RequestBody Body body) {
        return cancellations.request(user, id, body.reason());
    }

    @PostMapping(API + "/cancellation-requests/{id}/accept")
    CancellationService.View accept(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @RequestBody Body body) {
        return cancellations.accept(user, id, body.version());
    }

    @PostMapping(API + "/cancellation-requests/{id}/decline")
    CancellationService.View decline(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @RequestBody Body body) {
        return cancellations.decline(user, id, body.version(), body.note());
    }

    @GetMapping(API + "/cancellation-requests/open-count")
    Map<String, Long> openCount(@AuthenticationPrincipal SimsUserDetails user) {
        return Map.of("open", cancellations.openCount(user));
    }

    record Body(String reason, String note, Long version) { }
}
