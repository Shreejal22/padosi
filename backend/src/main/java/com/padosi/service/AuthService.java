package com.padosi.service;

import com.padosi.dto.AuthDtos.AuthResponse;
import com.padosi.dto.AuthDtos.GoogleAuthRequest;
import com.padosi.dto.AuthDtos.LoginRequest;
import com.padosi.dto.AuthDtos.RegisterRequest;
import com.padosi.dto.AuthDtos.UpdateLocationRequest;
import com.padosi.dto.AuthDtos.UserProfile;
import com.padosi.exception.ApiException;
import com.padosi.model.User;
import com.padosi.repository.UserRepository;
import com.padosi.security.JwtService;
import com.padosi.service.GoogleTokenVerifierService.GoogleUserInfo;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private static final double DEFAULT_LAT = 12.923365;
    private static final double DEFAULT_LNG = 77.501078;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final GoogleTokenVerifierService googleTokenVerifierService;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByEmailIgnoreCase(request.email())) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with this email already exists");
        }

        User user = User.builder()
                .fullName(request.fullName().trim())
                .email(request.email().trim().toLowerCase())
                .passwordHash(passwordEncoder.encode(request.password()))
                .apartmentLabel(request.apartmentLabel().trim())
                .neighbourhoodName(request.neighbourhoodName().trim())
                .latitude(request.latitude())
                .longitude(request.longitude())
                .authProvider("LOCAL")
                .defaultUpiId(cleanBlank(request.defaultUpiId()))
                .build();

        user = userRepository.save(user);
        String token = jwtService.generateToken(user);
        return new AuthResponse(token, toProfile(user));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmailIgnoreCase(request.email().trim())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password"));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }

        String token = jwtService.generateToken(user);
        return new AuthResponse(token, toProfile(user));
    }

    @Transactional
    public AuthResponse googleLogin(GoogleAuthRequest request) {
        GoogleUserInfo info;
        if (request.idToken() != null && !request.idToken().isBlank()) {
            info = googleTokenVerifierService.verifyIdToken(request.idToken().trim());
        } else if (!googleTokenVerifierService.isGoogleClientConfigured()
                && request.email() != null && !request.email().isBlank()) {
            // Test/local helper when Google OAuth keys are absent
            String cleanEmail = request.email().trim().toLowerCase();
            String cleanName = (request.fullName() != null && !request.fullName().isBlank())
                    ? request.fullName().trim()
                    : cleanEmail.substring(0, cleanEmail.indexOf('@'));
            info = new GoogleUserInfo("dev-" + cleanEmail, cleanEmail, cleanName, null);
        } else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Google sign-in credential is required");
        }

        return upsertGoogleUser(
                info,
                request.apartmentLabel(),
                request.neighbourhoodName(),
                request.latitude(),
                request.longitude()
        );
    }

    @Transactional
    public AuthResponse completeGoogleOAuthCodeLogin(String code, Double latitude, Double longitude) {
        GoogleUserInfo info = googleTokenVerifierService.exchangeCodeForUserInfo(code);
        return upsertGoogleUser(info, null, null, latitude, longitude);
    }

    private AuthResponse upsertGoogleUser(
            GoogleUserInfo info,
            String apartmentLabel,
            String neighbourhoodName,
            Double latitude,
            Double longitude
    ) {
        User user = userRepository.findByEmailIgnoreCase(info.email()).orElse(null);
        if (user == null) {
            double lat = latitude != null ? latitude : DEFAULT_LAT;
            double lng = longitude != null ? longitude : DEFAULT_LNG;
            String apt = cleanBlank(apartmentLabel) != null
                    ? apartmentLabel.trim()
                    : "RV Coliving PG";
            String area = cleanBlank(neighbourhoodName) != null
                    ? neighbourhoodName.trim()
                    : "Mailsandra, Bengaluru";

            user = userRepository.save(User.builder()
                    .fullName(info.fullName())
                    .email(info.email())
                    .passwordHash(passwordEncoder.encode(UUID.randomUUID().toString()))
                    .apartmentLabel(apt)
                    .neighbourhoodName(area)
                    .latitude(lat)
                    .longitude(lng)
                    .authProvider("GOOGLE")
                    .googleSub(info.sub())
                    .avatarUrl(info.avatarUrl())
                    .build());
        } else {
            if (user.getGoogleSub() == null) {
                user.setGoogleSub(info.sub());
            }
            if (info.avatarUrl() != null) {
                user.setAvatarUrl(info.avatarUrl());
            }
            if (latitude != null && longitude != null) {
                user.setLatitude(latitude);
                user.setLongitude(longitude);
            }
            user = userRepository.save(user);
        }

        String token = jwtService.generateToken(user);
        return new AuthResponse(token, toProfile(user));
    }

    @Transactional(readOnly = true)
    public UserProfile getProfile(Long userId) {
        User user = findUser(userId);
        return toProfile(user);
    }

    @Transactional
    public UserProfile updateLocation(Long userId, UpdateLocationRequest request) {
        User user = findUser(userId);
        user.setApartmentLabel(request.apartmentLabel().trim());
        user.setNeighbourhoodName(request.neighbourhoodName().trim());
        user.setLatitude(request.latitude());
        user.setLongitude(request.longitude());
        if (request.defaultUpiId() != null) {
            user.setDefaultUpiId(cleanBlank(request.defaultUpiId()));
        }
        return toProfile(userRepository.save(user));
    }

    @Transactional(readOnly = true)
    public User findUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
    }

    public UserProfile toProfile(User user) {
        return new UserProfile(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getApartmentLabel(),
                user.getNeighbourhoodName(),
                user.getLatitude(),
                user.getLongitude(),
                user.getAuthProvider(),
                user.getAvatarUrl(),
                user.getDefaultUpiId()
        );
    }

    private String cleanBlank(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }
}
