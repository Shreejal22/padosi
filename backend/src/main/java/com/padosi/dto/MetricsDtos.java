package com.padosi.dto;

import com.padosi.model.QuickCommercePlatform;
import java.math.BigDecimal;
import java.util.List;

public final class MetricsDtos {

    private MetricsDtos() {}

    public record PlatformConversionStat(
            QuickCommercePlatform platform,
            String platformDisplayName,
            long startedPolls,
            long thresholdReachedPolls,
            double conversionRatePct
    ) {}

    public record MetricsResponse(
            String primarySuccessMetricName,
            long totalPollsStarted,
            long pollsReachedThreshold,
            double thresholdConversionRatePct,
            long resolvedPollsCount,
            long resolvedThresholdReachedCount,
            double resolvedConversionRatePct,
            long activePollsCount,
            Double avgTimeToThresholdSeconds,
            BigDecimal totalPooledGmv,
            BigDecimal totalEstimatedFeesSaved,
            List<PlatformConversionStat> platformBreakdown
    ) {}
}
