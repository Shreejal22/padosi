package com.padosi.dto;

import com.padosi.dto.PollDtos.CreatePollRequest;
import com.padosi.dto.PollDtos.PollResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public final class CommunityDtos {

    private CommunityDtos() {}

    public record PostCommunityMessageRequest(
            @NotBlank @Size(min = 1, max = 400) String message,
            Long linkedPollId,
            @Valid CreatePollRequest newPoll
    ) {}

    public record CommunityMessageResponse(
            Long id,
            Long userId,
            String authorName,
            String apartmentLabel,
            String neighbourhoodName,
            double latitude,
            double longitude,
            Double distanceMeters,
            String message,
            PollResponse linkedPoll,
            Instant createdAt
    ) {}
}
