package com.padosi.config;

import com.padosi.model.User;
import com.padosi.repository.UserRepository;
import com.padosi.security.JwtService;
import com.padosi.security.UserPrincipal;
import io.jsonwebtoken.JwtException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class WebSocketAuthInterceptor implements ChannelInterceptor {

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtService jwtService;
    private final UserRepository userRepository;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor != null && StompCommand.CONNECT.equals(accessor.getCommand())) {
            List<String> authHeaders = accessor.getNativeHeader(HttpHeaders.AUTHORIZATION);
            if (authHeaders != null && !authHeaders.isEmpty()) {
                String raw = authHeaders.get(0);
                if (raw != null && raw.startsWith(BEARER_PREFIX)) {
                    String token = raw.substring(BEARER_PREFIX.length()).trim();
                    try {
                        Long userId = jwtService.extractUserId(token);
                        User user = userRepository.findById(userId)
                                .orElseThrow(() -> new MessagingException("User not found for WebSocket JWT"));
                        UserPrincipal principal = new UserPrincipal(
                                user.getId(),
                                user.getEmail(),
                                user.getFullName(),
                                user.getPasswordHash()
                        );
                        accessor.setUser(new UsernamePasswordAuthenticationToken(
                                principal, null, principal.getAuthorities()
                        ));
                    } catch (JwtException | IllegalArgumentException ex) {
                        throw new MessagingException("Invalid WebSocket JWT token", ex);
                    }
                }
            }
        }
        return message;
    }
}
