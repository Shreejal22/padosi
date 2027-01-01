package com.padosi.service;

public final class GeoDistanceUtil {

    private static final double EARTH_RADIUS_METERS = 6_371_000.0;
    private static final double METERS_PER_DEGREE_LAT = 111_320.0;

    private GeoDistanceUtil() {}

    public static double distanceMeters(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return Math.round(EARTH_RADIUS_METERS * c * 10.0) / 10.0;
    }

    public static BoundingBox boundingBox(double lat, double lng, double radiusMeters) {
        double latDelta = radiusMeters / METERS_PER_DEGREE_LAT;
        double cosLat = Math.max(0.01, Math.cos(Math.toRadians(lat)));
        double lngDelta = radiusMeters / (METERS_PER_DEGREE_LAT * cosLat);
        return new BoundingBox(
                lat - latDelta,
                lat + latDelta,
                lng - lngDelta,
                lng + lngDelta
        );
    }

    public record BoundingBox(double minLat, double maxLat, double minLng, double maxLng) {}
}
