package com.padosi.controller;

import com.padosi.dto.PollDtos.AddPollNoteRequest;
import com.padosi.dto.PollDtos.CreatePollRequest;
import com.padosi.dto.PollDtos.JoinPollRequest;
import com.padosi.dto.PollDtos.PlatformOptionResponse;
import com.padosi.dto.PollDtos.PollResponse;
import com.padosi.dto.PollDtos.SeedNearbyPollsRequest;
import com.padosi.dto.PollDtos.SettlementRequest;
import com.padosi.dto.PollDtos.UpdateDropNoteRequest;
import com.padosi.dto.PollDtos.UpdatePaymentDetailsRequest;
import com.padosi.dto.PollDtos.UpdatePollStatusRequest;
import com.padosi.dto.PollDtos.UpdateSplitStrategyRequest;
import com.padosi.exception.ApiException;
import com.padosi.model.QuickCommercePlatform;
import com.padosi.model.User;
import com.padosi.security.UserPrincipal;
import com.padosi.service.AuthService;
import com.padosi.service.PollService;
import jakarta.validation.Valid;
import java.util.Arrays;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/polls")
@RequiredArgsConstructor
public class PollController {

    private final PollService pollService;
    private final AuthService authService;

    @GetMapping("/platforms")
    public List<PlatformOptionResponse> getPlatforms() {
        return Arrays.stream(QuickCommercePlatform.values())
                .map(p -> new PlatformOptionResponse(
                        p,
                        p.getDisplayName(),
                        p.getDefaultMinThreshold(),
                        p.getDefaultBaseDeliveryFee(),
                        p.getDefaultSmallCartFee(),
                        p.getDefaultPlatformFee()
                ))
                .toList();
    }

    @GetMapping("/nearby")
    public List<PollResponse> findNearby(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lng,
            @RequestParam(defaultValue = "300") int radiusMeters,
            @RequestParam(defaultValue = "false") boolean includeAllStatuses
    ) {
        double queryLat;
        double queryLng;
        if (lat != null && lng != null) {
            queryLat = lat;
            queryLng = lng;
        } else if (principal != null) {
            User user = authService.findUser(principal.getId());
            queryLat = user.getLatitude();
            queryLng = user.getLongitude();
        } else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Choose a neighbourhood location to view nearby group orders");
        }
        return pollService.findNearbyPolls(queryLat, queryLng, radiusMeters, includeAllStatuses);
    }

    @GetMapping("/mine")
    public List<PollResponse> myPolls(@AuthenticationPrincipal UserPrincipal principal) {
        return pollService.findUserPolls(principal.getId());
    }

    @GetMapping("/{pollId}")
    public PollResponse getPoll(
            @PathVariable Long pollId,
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lng
    ) {
        Double resolvedLat = lat;
        Double resolvedLng = lng;
        if ((resolvedLat == null || resolvedLng == null) && principal != null) {
            User user = authService.findUser(principal.getId());
            resolvedLat = user.getLatitude();
            resolvedLng = user.getLongitude();
        }
        return pollService.getPoll(pollId, resolvedLat, resolvedLng);
    }

    @PostMapping
    public ResponseEntity<PollResponse> createPoll(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreatePollRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(pollService.createPoll(principal.getId(), request));
    }

    @PostMapping("/seed-nearby")
    public List<PollResponse> seedNearby(@Valid @RequestBody SeedNearbyPollsRequest request) {
        return pollService.seedSamplePollsAround(request.latitude(), request.longitude());
    }

    @PostMapping("/{pollId}/join")
    public PollResponse joinPoll(
            @PathVariable Long pollId,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody(required = false) JoinPollRequest request
    ) {
        return pollService.joinPoll(pollId, principal.getId(), request);
    }

    @PostMapping("/{pollId}/leave")
    public PollResponse leavePoll(
            @PathVariable Long pollId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return pollService.leavePoll(pollId, principal.getId());
    }

    @PatchMapping("/{pollId}/status")
    public PollResponse updateStatus(
            @PathVariable Long pollId,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdatePollStatusRequest request
    ) {
        return pollService.updateStatus(pollId, principal.getId(), request.status());
    }

    @PatchMapping("/{pollId}/strategy")
    public PollResponse updateSplitStrategy(
            @PathVariable Long pollId,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdateSplitStrategyRequest request
    ) {
        return pollService.updateSplitStrategy(pollId, principal.getId(), request.feeSplitStrategy());
    }

    @PatchMapping("/{pollId}/drop-note")
    public PollResponse updateDropNote(
            @PathVariable Long pollId,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdateDropNoteRequest request
    ) {
        return pollService.updateDropNote(pollId, principal.getId(), request.dropNote());
    }

    @PatchMapping("/{pollId}/payment-details")
    public PollResponse updatePaymentDetails(
            @PathVariable Long pollId,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdatePaymentDetailsRequest request
    ) {
        return pollService.updatePaymentDetails(pollId, principal.getId(), request);
    }

    @PatchMapping("/{pollId}/participants/{participantId}/settlement")
    public PollResponse toggleSettlement(
            @PathVariable Long pollId,
            @PathVariable Long participantId,
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody SettlementRequest request
    ) {
        return pollService.toggleSettlement(pollId, participantId, principal.getId(), request.settled());
    }

    @PostMapping("/{pollId}/notes")
    public PollResponse addNote(
            @PathVariable Long pollId,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AddPollNoteRequest request
    ) {
        return pollService.addPollNote(pollId, principal.getId(), request.message());
    }
}
