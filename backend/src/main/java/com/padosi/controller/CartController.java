package com.padosi.controller;

import com.padosi.dto.CartDtos.AddCartItemRequest;
import com.padosi.dto.CartDtos.UpdateCartItemRequest;
import com.padosi.dto.CartDtos.UpdateHostItemStatusRequest;
import com.padosi.dto.PollDtos.PollResponse;
import com.padosi.security.UserPrincipal;
import com.padosi.service.CartService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/polls/{pollId}/cart")
@RequiredArgsConstructor
public class CartController {

    private final CartService cartService;

    @PostMapping("/items")
    public ResponseEntity<PollResponse> addItem(
            @PathVariable Long pollId,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AddCartItemRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(cartService.addItem(pollId, principal.getId(), request));
    }

    @PatchMapping("/items/{itemId}")
    public PollResponse updateItem(
            @PathVariable Long pollId,
            @PathVariable Long itemId,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdateCartItemRequest request
    ) {
        return cartService.updateItem(pollId, itemId, principal.getId(), request);
    }

    @PatchMapping("/items/{itemId}/host-status")
    public PollResponse updateHostStatus(
            @PathVariable Long pollId,
            @PathVariable Long itemId,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdateHostItemStatusRequest request
    ) {
        return cartService.updateHostItemStatus(pollId, itemId, principal.getId(), request.hostStatus());
    }

    @DeleteMapping("/items/{itemId}")
    public PollResponse removeItem(
            @PathVariable Long pollId,
            @PathVariable Long itemId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return cartService.removeItem(pollId, itemId, principal.getId());
    }
}
