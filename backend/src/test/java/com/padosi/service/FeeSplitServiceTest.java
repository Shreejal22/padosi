package com.padosi.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.padosi.dto.PollDtos.PollResponse;
import com.padosi.model.CartItem;
import com.padosi.model.FeeSplitStrategy;
import com.padosi.model.OrderPoll;
import com.padosi.model.PollParticipant;
import com.padosi.model.PollStatus;
import com.padosi.model.QuickCommercePlatform;
import com.padosi.model.User;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class FeeSplitServiceTest {

    private final FeeSplitService feeSplitService = new FeeSplitService();

    @Test
    void proportionalSplitDistributesExactPaiseAndWaivesFeesAtThreshold() {
        User u1 = user(1L, "Ananya", "Tower A");
        User u2 = user(2L, "Rohan", "Tower B");
        User u3 = user(3L, "Meera", "Villa 12");

        OrderPoll poll = OrderPoll.builder()
                .id(10L)
                .creator(u1)
                .title("Evening Groceries")
                .platform(QuickCommercePlatform.ZEPTO) // min 199, del 25, small 20, platform 10
                .neighbourhoodName("Maple Residency")
                .pickupSpot("Main Gate")
                .latitude(12.9718)
                .longitude(77.6412)
                .radiusMeters(250)
                .minOrderThreshold(new BigDecimal("199.00"))
                .baseDeliveryFee(new BigDecimal("25.00"))
                .smallCartFee(new BigDecimal("20.00"))
                .platformFee(new BigDecimal("10.00"))
                .freeDeliveryAboveThreshold(true)
                .feeSplitStrategy(FeeSplitStrategy.PROPORTIONAL)
                .status(PollStatus.THRESHOLD_MET)
                .thresholdReached(true)
                .expiresAt(Instant.now().plusSeconds(600))
                .createdAt(Instant.now())
                .build();

        PollParticipant p1 = participant(101L, poll, u1);
        PollParticipant p2 = participant(102L, poll, u2);
        PollParticipant p3 = participant(103L, poll, u3);
        poll.getParticipants().addAll(List.of(p1, p2, p3));

        // Total = 100 + 70 + 30 = 200 (>= 199 threshold, so delivery & small cart waived, pool fees = 10.00)
        Map<Long, List<CartItem>> items = Map.of(
                101L, List.of(cartItem(1L, p1, "Milk", 1, "100.00")),
                102L, List.of(cartItem(2L, p2, "Bread", 1, "70.00")),
                103L, List.of(cartItem(3L, p3, "Eggs", 1, "30.00"))
        );

        PollResponse response = feeSplitService.buildPollResponse(poll, items, 0.0);

        assertThat(response.feeBreakdown().thresholdReached()).isTrue();
        assertThat(response.feeBreakdown().effectiveDeliveryFee()).isEqualByComparingTo("0.00");
        assertThat(response.feeBreakdown().effectiveSmallCartFee()).isEqualByComparingTo("0.00");
        assertThat(response.feeBreakdown().totalPoolFees()).isEqualByComparingTo("10.00");

        BigDecimal sumShares = response.participants().stream()
                .map(p -> p.feeShare())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        assertThat(sumShares).isEqualByComparingTo("10.00");

        // 50%, 35%, 15% of 10.00 = 5.00, 3.50, 1.50
        assertThat(response.participants().get(0).feeShare()).isEqualByComparingTo("5.00");
        assertThat(response.participants().get(1).feeShare()).isEqualByComparingTo("3.50");
        assertThat(response.participants().get(2).feeShare()).isEqualByComparingTo("1.50");

        // Each solo order would have paid 25 + 20 + 10 = 55.00
        assertThat(response.participants().get(0).estimatedSavings()).isEqualByComparingTo("50.00");
        assertThat(response.participants().get(1).estimatedSavings()).isEqualByComparingTo("51.50");
        assertThat(response.participants().get(2).estimatedSavings()).isEqualByComparingTo("53.50");
    }

    @Test
    void equalSplitHandlesOddPaiseWithoutLosingCentsAndSkipsEmptyCarts() {
        List<BigDecimal> shares = feeSplitService.computeFeeShares(
                new BigDecimal("10.00"),
                List.of(new BigDecimal("120.00"), new BigDecimal("80.00"), new BigDecimal("40.00"), BigDecimal.ZERO),
                new BigDecimal("240.00"),
                FeeSplitStrategy.EQUAL
        );

        assertThat(shares).hasSize(4);
        assertThat(shares.get(0)).isEqualByComparingTo("3.34");
        assertThat(shares.get(1)).isEqualByComparingTo("3.33");
        assertThat(shares.get(2)).isEqualByComparingTo("3.33");
        assertThat(shares.get(3)).isEqualByComparingTo("0.00");

        BigDecimal sum = shares.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        assertThat(sum).isEqualByComparingTo("10.00");
    }

    private User user(Long id, String name, String apt) {
        return User.builder()
                .id(id)
                .fullName(name)
                .email(name.toLowerCase() + "@test.local")
                .passwordHash("hash")
                .apartmentLabel(apt)
                .neighbourhoodName("Maple Residency")
                .latitude(12.9718)
                .longitude(77.6412)
                .build();
    }

    private PollParticipant participant(Long id, OrderPoll poll, User user) {
        return PollParticipant.builder()
                .id(id)
                .poll(poll)
                .user(user)
                .dropNote(user.getApartmentLabel())
                .joinedAt(Instant.now())
                .build();
    }

    private CartItem cartItem(Long id, PollParticipant participant, String name, int qty, String unitPrice) {
        return CartItem.builder()
                .id(id)
                .participant(participant)
                .itemName(name)
                .quantity(qty)
                .unitPrice(new BigDecimal(unitPrice))
                .build();
    }
}
