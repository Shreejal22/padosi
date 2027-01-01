package com.padosi.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class GeoDistanceUtilTest {

    @Test
    void calculatesAccurateNeighbourhoodDistances() {
        // Same point = 0 m
        assertThat(GeoDistanceUtil.distanceMeters(12.97180, 77.64120, 12.97180, 77.64120)).isZero();

        // Maple Tower A to Tower B (~109 m)
        double nearDist = GeoDistanceUtil.distanceMeters(12.97180, 77.64120, 12.97245, 77.64195);
        assertThat(nearDist).isBetween(95.0, 125.0);

        // Maple Tower A to 18th Main Corner (~533 m, outside 250-300m radius)
        double farDist = GeoDistanceUtil.distanceMeters(12.97180, 77.64120, 12.97560, 77.64420);
        assertThat(farDist).isBetween(500.0, 560.0);
    }

    @Test
    void boundingBoxEnclosesTargetPoint() {
        GeoDistanceUtil.BoundingBox box = GeoDistanceUtil.boundingBox(12.97180, 77.64120, 300);
        assertThat(12.97245).isBetween(box.minLat(), box.maxLat());
        assertThat(77.64195).isBetween(box.minLng(), box.maxLng());
    }
}
