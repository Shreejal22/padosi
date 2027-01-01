package com.padosi.controller;

import com.padosi.dto.CommunityDtos.CommunityMessageResponse;
import com.padosi.dto.CommunityDtos.PostCommunityMessageRequest;
import com.padosi.exception.ApiException;
import com.padosi.model.User;
import com.padosi.security.UserPrincipal;
import com.padosi.service.AuthService;
import com.padosi.service.CommunityService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/community")
@RequiredArgsConstructor
public class CommunityController {

    private final CommunityService communityService;
    private final AuthService authService;

    @GetMapping("/messages")
    public List<CommunityMessageResponse> getMessages(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lng,
            @RequestParam(defaultValue = "300") int radiusMeters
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
            throw new ApiException(HttpStatus.BAD_REQUEST, "Share or pick a location to view nearby community chat");
        }
        return communityService.findNearbyMessages(queryLat, queryLng, radiusMeters);
    }

    @PostMapping("/messages")
    public ResponseEntity<CommunityMessageResponse> postMessage(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody PostCommunityMessageRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(communityService.postMessage(principal.getId(), request));
    }
}
