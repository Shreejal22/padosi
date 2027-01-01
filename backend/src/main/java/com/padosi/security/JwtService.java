package com.padosi.security;

import com.padosi.model.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Date;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

    private final SecretKey signingKey;
    private final long expirationMs;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms}") long expirationMs
    ) {
        this.signingKey = deriveSigningKey(secret);
        this.expirationMs = expirationMs;
    }

    public String generateToken(User user) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + expirationMs);
        return Jwts.builder()
                .subject(String.valueOf(user.getId()))
                .claim("email", user.getEmail())
                .claim("name", user.getFullName())
                .issuedAt(now)
                .expiration(expiry)
                .signWith(signingKey)
                .compact();
    }

    public Claims parseAndValidate(String token) throws JwtException {
        return Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public Long extractUserId(String token) {
        return Long.parseLong(parseAndValidate(token).getSubject());
    }

    public String generateOAuthState(Double lat, Double lng) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + 600_000L);
        var builder = Jwts.builder()
                .subject("google-oauth-state")
                .issuedAt(now)
                .expiration(expiry);
        if (lat != null && lng != null) {
            builder.claim("lat", lat).claim("lng", lng);
        }
        return builder.signWith(signingKey).compact();
    }

    public Claims parseOAuthState(String stateToken) throws JwtException {
        Claims claims = parseAndValidate(stateToken);
        if (!"google-oauth-state".equals(claims.getSubject())) {
            throw new JwtException("Invalid OAuth state");
        }
        return claims;
    }

    private SecretKey deriveSigningKey(String secret) {
        byte[] raw = secret.getBytes(StandardCharsets.UTF_8);
        if (raw.length >= 32) {
            return Keys.hmacShaKeyFor(raw);
        }
        try {
            byte[] hashed = MessageDigest.getInstance("SHA-256").digest(raw);
            return Keys.hmacShaKeyFor(hashed);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
