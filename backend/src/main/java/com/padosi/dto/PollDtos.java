package com.padosi.dto;

import com.padosi.model.CartItemHostStatus;
import com.padosi.model.FeeSplitStrategy;
import com.padosi.model.PollStatus;
import com.padosi.model.QuickCommercePlatform;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class PollDtos {

    private PollDtos() {}

    public record CreatePollRequest(
            @NotBlank @Size(min = 3, max = 160) String title,
            @NotNull QuickCommercePlatform platform,
            @NotBlank @Size(max = 180) String pickupSpot,
            @Min(10) @Max(1000) Integer radiusMeters,
            @DecimalMin("50.00") BigDecimal minOrderThreshold,
            @DecimalMin("0.00") BigDecimal baseDeliveryFee,
            @DecimalMin("0.00") BigDecimal smallCartFee,
            @DecimalMin("0.00") BigDecimal platformFee,
            Boolean freeDeliveryAboveThreshold,
            FeeSplitStrategy feeSplitStrategy,
            @Min(5) @Max(180) Integer durationMinutes,
            @Size(max = 120) String hostUpiId,
            @Size(max = 120) String hostUpiName,
            @Size(max = 100000) String hostQrImageUrl
    ) {}

    public record UpdatePaymentDetailsRequest(
            @Size(max = 120) String hostUpiId,
            @Size(max = 120) String hostUpiName,
            @Size(max = 100000) String hostQrImageUrl
    ) {}

    public record SeedNearbyPollsRequest(
            @NotNull @DecimalMin("-90.0") @DecimalMax("90.0") Double latitude,
            @NotNull @DecimalMin("-180.0") @DecimalMax("180.0") Double longitude
    ) {}

    public record JoinPollRequest(
            @Size(max = 180) String dropNote
    ) {}

    public record UpdatePollStatusRequest(
            @NotNull PollStatus status
    ) {}

    public record UpdateSplitStrategyRequest(
            @NotNull FeeSplitStrategy feeSplitStrategy
    ) {}

    public record UpdateDropNoteRequest(
            @Size(max = 180) String dropNote
    ) {}

    public record SettlementRequest(
            boolean settled
    ) {}

    public record AddPollNoteRequest(
            @NotBlank @Size(min = 1, max = 280) String message
    ) {}

    public record PollNoteResponse(
            Long id,
            Long userId,
            String authorName,
            String apartmentLabel,
            String message,
            Instant createdAt
    ) {}

    public record PlatformOptionResponse(
            QuickCommercePlatform platform,
            String displayName,
            BigDecimal defaultMinThreshold,
            BigDecimal defaultBaseDeliveryFee,
            BigDecimal defaultSmallCartFee,
            BigDecimal defaultPlatformFee
    ) {}

    public record CartItemResponse(
            Long id,
            String itemName,
            int quantity,
            BigDecimal unitPrice,
            BigDecimal lineTotal,
            String notes,
            CartItemHostStatus hostStatus
    ) {}

    public record ParticipantResponse(
            Long participantId,
            Long userId,
            String fullName,
            String apartmentLabel,
            String dropNote,
            boolean isCreator,
            boolean settled,
            Instant settledAt,
            BigDecimal cartSubtotal,
            BigDecimal feeShare,
            BigDecimal soloFeeEstimate,
            BigDecimal estimatedSavings,
            BigDecimal netTotal,
            List<CartItemResponse> items,
            Instant joinedAt
    ) {}

    public record FeeBreakdownResponse(
            BigDecimal totalCartAmount,
            BigDecimal minOrderThreshold,
            BigDecimal amountRemainingToThreshold,
            double thresholdProgressPct,
            boolean thresholdReached,
            BigDecimal effectiveDeliveryFee,
            BigDecimal effectiveSmallCartFee,
            BigDecimal effectivePlatformFee,
            BigDecimal totalPoolFees,
            BigDecimal totalEstimatedSavings
    ) {}

    public record PollResponse(
            Long id,
            Long creatorId,
            String creatorName,
            String creatorApartment,
            String title,
            QuickCommercePlatform platform,
            String platformDisplayName,
            String neighbourhoodName,
            String pickupSpot,
            double latitude,
            double longitude,
            int radiusMeters,
            Double distanceMeters,
            FeeSplitStrategy feeSplitStrategy,
            boolean freeDeliveryAboveThreshold,
            PollStatus status,
            boolean thresholdReached,
            Instant thresholdReachedAt,
            Instant expiresAt,
            Instant createdAt,
            String hostUpiId,
            String hostUpiName,
            String hostQrImageUrl,
            int participantCount,
            FeeBreakdownResponse feeBreakdown,
            List<ParticipantResponse> participants,
            List<PollNoteResponse> notes
    ) {}

    public record PollEventMessage(
            String eventType,
            Long pollId,
            String actorName,
            String summary,
            PollResponse poll,
            Instant timestamp
    ) {}
}
