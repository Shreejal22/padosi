package com.padosi.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.padosi.exception.ApiException;
import com.padosi.security.JwtService;
import io.jsonwebtoken.Claims;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

@Service
public class GoogleTokenVerifierService {

    private final RestClient oauthClient;
    private final RestClient userInfoClient;
    private final JwtService jwtService;
    private final String configuredClientId;
    private final String configuredClientSecret;
    private final String redirectUri;

    public GoogleTokenVerifierService(
            JwtService jwtService,
            @Value("${app.google.client-id:}") String configuredClientId,
            @Value("${app.google.client-secret:}") String configuredClientSecret,
            @Value("${app.google.redirect-uri:http://localhost:8080/api/auth/google/callback}") String redirectUri
    ) {
        this.jwtService = jwtService;
        this.oauthClient = RestClient.create("https://oauth2.googleapis.com");
        this.userInfoClient = RestClient.create("https://openidconnect.googleapis.com");
        this.configuredClientId = configuredClientId != null ? configuredClientId.trim() : "";
        this.configuredClientSecret = configuredClientSecret != null ? configuredClientSecret.trim() : "";
        this.redirectUri = redirectUri != null ? redirectUri.trim() : "";
    }

    public boolean isGoogleClientConfigured() {
        return !configuredClientId.isEmpty() && !configuredClientSecret.isEmpty();
    }

    public String getConfiguredClientId() {
        return configuredClientId;
    }

    public String getRedirectUri() {
        return redirectUri;
    }

    public String buildAuthorizationUrl(Double lat, Double lng) {
        if (!isGoogleClientConfigured()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Google login keys (GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET) are not configured yet");
        }
        String state = jwtService.generateOAuthState(lat, lng);
        return "https://accounts.google.com/o/oauth2/v2/auth"
                + "?client_id=" + encode(configuredClientId)
                + "&redirect_uri=" + encode(redirectUri)
                + "&response_type=code"
                + "&scope=" + encode("openid email profile")
                + "&state=" + encode(state)
                + "&prompt=" + encode("select_account");
    }

    public OAuthStateCoords parseStateCoords(String state) {
        if (state == null || state.isBlank()) {
            return new OAuthStateCoords(null, null);
        }
        Claims claims = jwtService.parseOAuthState(state);
        Double lat = claims.get("lat", Double.class);
        Double lng = claims.get("lng", Double.class);
        return new OAuthStateCoords(lat, lng);
    }

    public GoogleUserInfo exchangeCodeForUserInfo(String code) {
        if (!isGoogleClientConfigured()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Google OAuth is not configured");
        }
        try {
            MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
            form.add("code", code);
            form.add("client_id", configuredClientId);
            form.add("client_secret", configuredClientSecret);
            form.add("redirect_uri", redirectUri);
            form.add("grant_type", "authorization_code");

            JsonNode tokenResponse = oauthClient.post()
                    .uri("/token")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(JsonNode.class);

            if (tokenResponse == null || !tokenResponse.hasNonNull("access_token")) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "Failed to exchange Google authorization code");
            }

            String accessToken = tokenResponse.path("access_token").asText();
            JsonNode profile = userInfoClient.get()
                    .uri("/v1/userinfo")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .retrieve()
                    .body(JsonNode.class);

            if (profile == null || !profile.hasNonNull("email")) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "Could not fetch Google account details");
            }
            if (!profile.path("email_verified").asBoolean(true)) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "Google email is not verified");
            }
            return new GoogleUserInfo(
                    profile.path("sub").asText(),
                    profile.path("email").asText().toLowerCase(),
                    profile.path("name").asText(profile.path("email").asText()),
                    profile.path("picture").asText(null)
            );
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Google sign-in failed while verifying credentials");
        }
    }

    public GoogleUserInfo verifyIdToken(String idToken) {
        try {
            JsonNode payload = oauthClient.get()
                    .uri("/tokeninfo?id_token={token}", idToken)
                    .retrieve()
                    .body(JsonNode.class);

            if (payload == null || !payload.hasNonNull("email")) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "Could not verify Google account");
            }
            if (!"true".equalsIgnoreCase(payload.path("email_verified").asText("false"))) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "Google email address is not verified");
            }
            String aud = payload.path("aud").asText("");
            if (!configuredClientId.isEmpty() && !configuredClientId.equals(aud)) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "Google token does not match this app");
            }
            return new GoogleUserInfo(
                    payload.path("sub").asText(),
                    payload.path("email").asText().toLowerCase(),
                    payload.path("name").asText(payload.path("email").asText()),
                    payload.path("picture").asText(null)
            );
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid or expired Google sign-in token");
        }
    }

    private String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    public record GoogleUserInfo(String sub, String email, String fullName, String avatarUrl) {}

    public record OAuthStateCoords(Double latitude, Double longitude) {}
}
