package com.padosi.service;

import com.padosi.dto.MetricsDtos.MetricsResponse;
import com.padosi.dto.MetricsDtos.PlatformConversionStat;
import com.padosi.dto.PollDtos.PollResponse;
import com.padosi.model.CartItem;
import com.padosi.model.OrderPoll;
import com.padosi.model.PollStatus;
import com.padosi.model.QuickCommercePlatform;
import com.padosi.repository.OrderPollRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class MetricsService {

    private final OrderPollRepository orderPollRepository;
    private final PollService pollService;
    private final FeeSplitService feeSplitService;

    @Transactional(readOnly = true)
    public MetricsResponse computeMetrics() {
        List<OrderPoll> allPolls = orderPollRepository.findAllDetailed();
        List<Long> pollIds = allPolls.stream().map(OrderPoll::getId).toList();
        Map<Long, Map<Long, List<CartItem>>> itemsByPoll = pollService.groupItemsByPollAndParticipant(pollIds);

        long totalStarted = allPolls.size();
        long thresholdReachedCount = 0;
        long resolvedCount = 0;
        long resolvedReachedCount = 0;
        long activeCount = 0;

        long totalSecondsToThreshold = 0;
        long timedThresholdCount = 0;

        BigDecimal totalPooledGmv = BigDecimal.ZERO;
        BigDecimal totalFeesSaved = BigDecimal.ZERO;

        for (OrderPoll poll : allPolls) {
            if (poll.isThresholdReached()) {
                thresholdReachedCount++;
                if (poll.getThresholdReachedAt() != null && poll.getCreatedAt() != null) {
                    long seconds = Math.max(0, Duration.between(poll.getCreatedAt(), poll.getThresholdReachedAt()).toSeconds());
                    totalSecondsToThreshold += seconds;
                    timedThresholdCount++;
                }
            }

            if (poll.getStatus().isActiveOnRadar()) {
                activeCount++;
            } else {
                resolvedCount++;
                if (poll.isThresholdReached()) {
                    resolvedReachedCount++;
                }
            }

            if (poll.getStatus() != PollStatus.CANCELLED && poll.getStatus() != PollStatus.EXPIRED) {
                PollResponse resp = feeSplitService.buildPollResponse(
                        poll,
                        itemsByPoll.getOrDefault(poll.getId(), Map.of()),
                        null
                );
                totalPooledGmv = totalPooledGmv.add(resp.feeBreakdown().totalCartAmount());
                totalFeesSaved = totalFeesSaved.add(resp.feeBreakdown().totalEstimatedSavings());
            }
        }

        double overallConversionPct = pct(thresholdReachedCount, totalStarted);
        double resolvedConversionPct = pct(resolvedReachedCount, resolvedCount);
        Double avgSecondsToThreshold = timedThresholdCount > 0
                ? Math.round((totalSecondsToThreshold * 10.0) / timedThresholdCount) / 10.0
                : null;

        List<PlatformConversionStat> platformBreakdown = Arrays.stream(QuickCommercePlatform.values())
                .map(platform -> {
                    List<OrderPoll> subset = allPolls.stream()
                            .filter(p -> p.getPlatform() == platform)
                            .toList();
                    long started = subset.size();
                    long reached = subset.stream().filter(OrderPoll::isThresholdReached).count();
                    return new PlatformConversionStat(
                            platform,
                            platform.getDisplayName(),
                            started,
                            reached,
                            pct(reached, started)
                    );
                })
                .toList();

        return new MetricsResponse(
                "Share of started polls reaching minimum-order threshold",
                totalStarted,
                thresholdReachedCount,
                overallConversionPct,
                resolvedCount,
                resolvedReachedCount,
                resolvedConversionPct,
                activeCount,
                avgSecondsToThreshold,
                totalPooledGmv.setScale(2, RoundingMode.HALF_UP),
                totalFeesSaved.setScale(2, RoundingMode.HALF_UP),
                platformBreakdown
        );
    }

    private double pct(long num, long den) {
        if (den == 0) {
            return 0.0;
        }
        return Math.round((num * 1000.0) / den) / 10.0;
    }
}
