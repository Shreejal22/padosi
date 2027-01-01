package com.padosi.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class AuthDtos {

    private AuthDtos() {}

    public record RegisterRequest(
            @NotBlank @Size(min = 2, max = 100) String fullName,
            @NotBlank @Email @Size(max = 150) String email,
            @NotBlank @Size(min = 6, max = 100) String password,
            @NotBlank @Size(max = 120) String apartmentLabel,
            @NotBlank @Size(max = 120) String neighbourhoodName,
            @NotNull @DecimalMin("-90.0") @DecimalMax("90.0") Double latitude,
            @NotNull @DecimalMin("-180.0") @DecimalMax("180.0") Double longitude,
            @Size(max = 120) String defaultUpiId
    ) {}

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record GoogleAuthRequest(
            String idToken,
            @Email @Size(max = 150) String email,
            @Size(max = 100) String fullName,
            @Size(max = 120) String apartmentLabel,
            @Size(max = 120) String neighbourhoodName,
            @DecimalMin("-90.0") @DecimalMax("90.0") Double latitude,
            @DecimalMin("-180.0") @DecimalMax("180.0") Double longitude
    ) {}

    public record UpdateLocationRequest(
            @NotBlank @Size(max = 120) String apartmentLabel,
            @NotBlank @Size(max = 120) String neighbourhoodName,
            @NotNull @DecimalMin("-90.0") @DecimalMax("90.0") Double latitude,
            @NotNull @DecimalMin("-180.0") @DecimalMax("180.0") Double longitude,
            @Size(max = 120) String defaultUpiId
    ) {}

    public record UserProfile(
            Long id,
            String fullName,
            String email,
            String apartmentLabel,
            String neighbourhoodName,
            double latitude,
            double longitude,
            String authProvider,
            String avatarUrl,
            String defaultUpiId
    ) {}

    public record AuthResponse(
            String token,
            UserProfile user
    ) {}
}
