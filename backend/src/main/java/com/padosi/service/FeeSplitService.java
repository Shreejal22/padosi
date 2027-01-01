package com.padosi.service;

import com.padosi.dto.PollDtos.CartItemResponse;
import com.padosi.dto.PollDtos.FeeBreakdownResponse;
import com.padosi.dto.PollDtos.ParticipantResponse;
import com.padosi.dto.PollDtos.PollNoteResponse;
import com.padosi.dto.PollDtos.PollResponse;
import com.padosi.model.CartItem;
import com.padosi.model.FeeSplitStrategy;
import com.padosi.model.OrderPoll;
import com.padosi.model.PollParticipant;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class FeeSplitService {

    private static final BigDecimal ZERO = new BigDecimal("0.00");
    private static final BigDecimal ONE_HUNDRED = new BigDecimal("100");
    private static final BigDecimal ONE_PAISA = new BigDecimal("0.01");

    public PollResponse buildPollResponse(
            OrderPoll poll,
            Map<Long, List<CartItem>> itemsByParticipantId,
            Double distanceMeters
    ) {
        return buildPollResponse(poll, itemsByParticipantId, List.of(), distanceMeters);
    }

    public PollResponse buildPollResponse(
            OrderPoll poll,
            Map<Long, List<CartItem>> itemsByParticipantId,
            List<PollNoteResponse> notes,
            Double distanceMeters
    ) {
        List<PollParticipant> participants = poll.getParticipants();
        List<BigDecimal> subtotals = new ArrayList<>(participants.size());
        BigDecimal totalCartAmount = ZERO;

        for (PollParticipant participant : participants) {
            List<CartItem> items = itemsByParticipantId.getOrDefault(participant.getId(), List.of());
            BigDecimal sub = items.stream()
                    .map(CartItem::getLineTotal)
                    .reduce(ZERO, BigDecimal::add)
                    .setScale(2, RoundingMode.HALF_UP);
            subtotals.add(sub);
            totalCartAmount = totalCartAmount.add(sub);
        }

        boolean thresholdCurrentlyMet = totalCartAmount.compareTo(poll.getMinOrderThreshold()) >= 0;
        BigDecimal effectiveDeliveryFee = (thresholdCurrentlyMet && poll.isFreeDeliveryAboveThreshold())
                ? ZERO
                : poll.getBaseDeliveryFee().setScale(2, RoundingMode.HALF_UP);
        BigDecimal effectiveSmallCartFee = thresholdCurrentlyMet
                ? ZERO
                : poll.getSmallCartFee().setScale(2, RoundingMode.HALF_UP);
        BigDecimal effectivePlatformFee = poll.getPlatformFee().setScale(2, RoundingMode.HALF_UP);

        BigDecimal totalPoolFees = effectiveDeliveryFee
                .add(effectiveSmallCartFee)
                .add(effectivePlatformFee)
                .setScale(2, RoundingMode.HALF_UP);

        List<BigDecimal> feeShares = computeFeeShares(
                totalPoolFees,
                subtotals,
                totalCartAmount,
                poll.getFeeSplitStrategy()
        );

        List<ParticipantResponse> participantResponses = new ArrayList<>(participants.size());
        BigDecimal totalSavings = ZERO;

        for (int i = 0; i < participants.size(); i++) {
            PollParticipant participant = participants.get(i);
            BigDecimal sub = subtotals.get(i);
            BigDecimal feeShare = feeShares.get(i);
            BigDecimal soloFee = computeSoloFeeEstimate(poll, sub);
            BigDecimal savings = sub.compareTo(BigDecimal.ZERO) > 0
                    ? soloFee.subtract(feeShare).max(ZERO)
                    : ZERO;
            totalSavings = totalSavings.add(savings);

            List<CartItemResponse> itemDtos = itemsByParticipantId
                    .getOrDefault(participant.getId(), List.of())
                    .stream()
                    .map(ci -> new CartItemResponse(
                            ci.getId(),
                            ci.getItemName(),
                            ci.getQuantity(),
                            ci.getUnitPrice().setScale(2, RoundingMode.HALF_UP),
                            ci.getLineTotal().setScale(2, RoundingMode.HALF_UP),
                            ci.getNotes(),
                            ci.getHostStatus()
                    ))
                    .toList();

            participantResponses.add(new ParticipantResponse(
                    participant.getId(),
                    participant.getUser().getId(),
                    participant.getUser().getFullName(),
                    participant.getUser().getApartmentLabel(),
                    participant.getDropNote(),
                    participant.getUser().getId().equals(poll.getCreator().getId()),
                    participant.isSettled(),
                    participant.getSettledAt(),
                    sub,
                    feeShare,
                    soloFee,
                    savings,
                    sub.add(feeShare).setScale(2, RoundingMode.HALF_UP),
                    itemDtos,
                    participant.getJoinedAt()
            ));
        }

        BigDecimal remaining = poll.getMinOrderThreshold().subtract(totalCartAmount).max(ZERO);
        double progressPct = poll.getMinOrderThreshold().compareTo(BigDecimal.ZERO) > 0
                ? Math.min(100.0, totalCartAmount
                        .multiply(ONE_HUNDRED)
                        .divide(poll.getMinOrderThreshold(), 1, RoundingMode.HALF_UP)
                        .doubleValue())
                : 100.0;

        FeeBreakdownResponse feeBreakdown = new FeeBreakdownResponse(
                totalCartAmount.setScale(2, RoundingMode.HALF_UP),
                poll.getMinOrderThreshold().setScale(2, RoundingMode.HALF_UP),
                remaining.setScale(2, RoundingMode.HALF_UP),
                progressPct,
                thresholdCurrentlyMet,
                effectiveDeliveryFee,
                effectiveSmallCartFee,
                effectivePlatformFee,
                totalPoolFees,
                totalSavings.setScale(2, RoundingMode.HALF_UP)
        );

        return new PollResponse(
                poll.getId(),
                poll.getCreator().getId(),
                poll.getCreator().getFullName(),
                poll.getCreator().getApartmentLabel(),
                poll.getTitle(),
                poll.getPlatform(),
                poll.getPlatform().getDisplayName(),
                poll.getNeighbourhoodName(),
                poll.getPickupSpot(),
                poll.getLatitude(),
                poll.getLongitude(),
                poll.getRadiusMeters(),
                distanceMeters,
                poll.getFeeSplitStrategy(),
                poll.isFreeDeliveryAboveThreshold(),
                poll.getStatus(),
                poll.isThresholdReached(),
                poll.getThresholdReachedAt(),
                poll.getExpiresAt(),
                poll.getCreatedAt(),
                poll.getHostUpiId(),
                poll.getHostUpiName(),
                poll.getHostQrImageUrl(),
                participantResponses.size(),
                feeBreakdown,
                participantResponses,
                notes != null ? notes : List.of()
        );
    }

    /**
     * Splits totalPoolFees across participants so the shares sum to totalPoolFees down to the exact paisa.
     * For PROPORTIONAL splits, only participants with non-zero carts are billed unless everyone has an empty cart.
     */
    public List<BigDecimal> computeFeeShares(
            BigDecimal totalPoolFees,
            List<BigDecimal> subtotals,
            BigDecimal totalCartAmount,
            FeeSplitStrategy strategy
    ) {
        int n = subtotals.size();
        List<BigDecimal> shares = new ArrayList<>(n);
        if (n == 0) {
            return shares;
        }
        if (totalPoolFees.compareTo(BigDecimal.ZERO) <= 0) {
            for (int i = 0; i < n; i++) {
                shares.add(ZERO);
            }
            return shares;
        }

        if (strategy == FeeSplitStrategy.PROPORTIONAL && totalCartAmount.compareTo(BigDecimal.ZERO) > 0) {
            List<RemainderEntry> remainders = new ArrayList<>(n);
            BigDecimal allocated = ZERO;

            for (int i = 0; i < n; i++) {
                BigDecimal sub = subtotals.get(i);
                if (sub.compareTo(BigDecimal.ZERO) <= 0) {
                    shares.add(ZERO);
                    continue;
                }
                BigDecimal exact = totalPoolFees.multiply(sub)
                        .divide(totalCartAmount, 8, RoundingMode.DOWN);
                BigDecimal floored = exact.setScale(2, RoundingMode.DOWN);
                shares.add(floored);
                allocated = allocated.add(floored);
                remainders.add(new RemainderEntry(i, exact.subtract(floored)));
            }

            distributeLeftoverPaise(shares, totalPoolFees.subtract(allocated), remainders);
            return shares;
        }

        // EQUAL split (or fallback when cart total is 0)
        List<Integer> activeIndices = new ArrayList<>();
        if (totalCartAmount.compareTo(BigDecimal.ZERO) > 0) {
            for (int i = 0; i < n; i++) {
                if (subtotals.get(i).compareTo(BigDecimal.ZERO) > 0) {
                    activeIndices.add(i);
                }
            }
        }
        if (activeIndices.isEmpty()) {
            for (int i = 0; i < n; i++) {
                activeIndices.add(i);
            }
        }

        for (int i = 0; i < n; i++) {
            shares.add(ZERO);
        }

        BigDecimal divisor = BigDecimal.valueOf(activeIndices.size());
        BigDecimal baseShare = totalPoolFees.divide(divisor, 2, RoundingMode.DOWN);
        BigDecimal allocated = ZERO;
        List<RemainderEntry> remainders = new ArrayList<>(activeIndices.size());

        for (int idx : activeIndices) {
            shares.set(idx, baseShare);
            allocated = allocated.add(baseShare);
            remainders.add(new RemainderEntry(idx, BigDecimal.ZERO));
        }

        distributeLeftoverPaise(shares, totalPoolFees.subtract(allocated), remainders);
        return shares;
    }

    public BigDecimal computeSoloFeeEstimate(OrderPoll poll, BigDecimal participantCartSubtotal) {
        if (participantCartSubtotal.compareTo(BigDecimal.ZERO) <= 0) {
            return ZERO;
        }
        boolean soloMeetsThreshold = participantCartSubtotal.compareTo(poll.getMinOrderThreshold()) >= 0;
        BigDecimal delivery = (soloMeetsThreshold && poll.isFreeDeliveryAboveThreshold())
                ? ZERO
                : poll.getBaseDeliveryFee();
        BigDecimal smallCart = soloMeetsThreshold ? ZERO : poll.getSmallCartFee();
        return delivery.add(smallCart).add(poll.getPlatformFee()).setScale(2, RoundingMode.HALF_UP);
    }

    private void distributeLeftoverPaise(
            List<BigDecimal> shares,
            BigDecimal leftover,
            List<RemainderEntry> entries
    ) {
        int paise = leftover.movePointRight(2).intValueExact();
        if (paise <= 0 || entries.isEmpty()) {
            return;
        }
        entries.sort(Comparator.comparing(RemainderEntry::remainder).reversed()
                .thenComparingInt(RemainderEntry::index));
        for (int i = 0; i < paise; i++) {
            int targetIdx = entries.get(i % entries.size()).index();
            shares.set(targetIdx, shares.get(targetIdx).add(ONE_PAISA));
        }
    }

    private record RemainderEntry(int index, BigDecimal remainder) {}
}
