package com.padosi.controller;

import com.padosi.dto.MetricsDtos.MetricsResponse;
import com.padosi.service.MetricsService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/metrics")
@RequiredArgsConstructor
public class MetricsController {

    private final MetricsService metricsService;

    @GetMapping
    public MetricsResponse getMetrics() {
        return metricsService.computeMetrics();
    }
}
