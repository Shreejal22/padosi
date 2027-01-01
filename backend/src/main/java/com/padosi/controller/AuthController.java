package com.padosi.controller;

import com.padosi.dto.AuthDtos.AuthResponse;
import com.padosi.dto.AuthDtos.GoogleAuthRequest;
import com.padosi.dto.AuthDtos.LoginRequest;
import com.padosi.dto.AuthDtos.RegisterRequest;
import com.padosi.dto.AuthDtos.UpdateLocationRequest;
import com.padosi.dto.AuthDtos.UserProfile;
import com.padosi.security.UserPrincipal;
import com.padosi.service.AuthService;
import com.padosi.service.GoogleTokenVerifierService;
import com.padosi.service.GoogleTokenVerifierService.OAuthStateCoords;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final GoogleTokenVerifierService googleTokenVerifierService;

    @Value("${app.frontend-url:http://localhost:5173}")
    private String frontendUrl;

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @PostMapping("/google")
    public AuthResponse googleLogin(@Valid @RequestBody GoogleAuthRequest request) {
        return authService.googleLogin(request);
    }

    @GetMapping("/google-config")
    public Map<String, Object> googleConfig() {
        return Map.of(
                "configured", googleTokenVerifierService.isGoogleClientConfigured(),
                "redirectUri", googleTokenVerifierService.getRedirectUri()
        );
    }

    @GetMapping("/google/start")
    public void googleOAuthStart(
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lng,
            HttpServletResponse response
    ) throws IOException {
        if (!googleTokenVerifierService.isGoogleClientConfigured()) {
            String err = URLEncoder.encode(
                    "Google Client ID and Client Secret are not set in .env yet",
                    StandardCharsets.UTF_8
            );
            response.sendRedirect(frontendUrl + "/?authError=" + err);
            return;
        }
        String authUrl = googleTokenVerifierService.buildAuthorizationUrl(lat, lng);
        response.sendRedirect(authUrl);
    }

    @GetMapping("/google/callback")
    public void googleOAuthCallback(
            @RequestParam(required = false) String code,
            @RequestParam(required = false) String state,
            @RequestParam(required = false) String error,
            HttpServletResponse response
    ) throws IOException {
        if (error != null && !error.isBlank()) {
            String msg = URLEncoder.encode("Google sign-in was cancelled", StandardCharsets.UTF_8);
            response.sendRedirect(frontendUrl + "/?authError=" + msg);
            return;
        }
        if (code == null || code.isBlank()) {
            String msg = URLEncoder.encode("Missing authorization code from Google", StandardCharsets.UTF_8);
            response.sendRedirect(frontendUrl + "/?authError=" + msg);
            return;
        }
        try {
            OAuthStateCoords coords = googleTokenVerifierService.parseStateCoords(state);
            AuthResponse authResponse = authService.completeGoogleOAuthCodeLogin(
                    code, coords.latitude(), coords.longitude());
            String token = URLEncoder.encode(authResponse.token(), StandardCharsets.UTF_8);
            response.sendRedirect(frontendUrl + "/#googleToken=" + token);
        } catch (Exception ex) {
            String msg = URLEncoder.encode(
                    ex.getMessage() != null ? ex.getMessage() : "Google sign-in failed",
                    StandardCharsets.UTF_8
            );
            response.sendRedirect(frontendUrl + "/?authError=" + msg);
        }
    }

    @GetMapping("/me")
    public UserProfile me(@AuthenticationPrincipal UserPrincipal principal) {
        return authService.getProfile(principal.getId());
    }

    @PutMapping("/location")
    public UserProfile updateLocation(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdateLocationRequest request
    ) {
        return authService.updateLocation(principal.getId(), request);
    }
}
