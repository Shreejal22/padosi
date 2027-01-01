package com.padosi.repository;

import com.padosi.model.CommunityMessage;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CommunityMessageRepository extends JpaRepository<CommunityMessage, Long> {

    @Query(value = """
            SELECT m.id AS messageId,
                   (6371000.0 * ACOS(LEAST(1.0, GREATEST(-1.0,
                       COS(RADIANS(:lat)) * COS(RADIANS(m.latitude)) * COS(RADIANS(m.longitude) - RADIANS(:lng))
                       + SIN(RADIANS(:lat)) * SIN(RADIANS(m.latitude))
                   )))) AS distanceMeters
            FROM community_messages m
            WHERE m.latitude BETWEEN :minLat AND :maxLat
              AND m.longitude BETWEEN :minLng AND :maxLng
              AND (6371000.0 * ACOS(LEAST(1.0, GREATEST(-1.0,
                       COS(RADIANS(:lat)) * COS(RADIANS(m.latitude)) * COS(RADIANS(m.longitude) - RADIANS(:lng))
                       + SIN(RADIANS(:lat)) * SIN(RADIANS(m.latitude))
                   )))) <= :radiusMeters
            ORDER BY m.created_at DESC, m.id DESC
            LIMIT 60
            """, nativeQuery = true)
    List<NearbyMessageProjection> findNearbyMessageIds(
            @Param("lat") double lat,
            @Param("lng") double lng,
            @Param("minLat") double minLat,
            @Param("maxLat") double maxLat,
            @Param("minLng") double minLng,
            @Param("maxLng") double maxLng,
            @Param("radiusMeters") double radiusMeters
    );

    @Query("""
            SELECT m
            FROM CommunityMessage m
            JOIN FETCH m.user
            LEFT JOIN FETCH m.linkedPoll
            WHERE m.id IN :ids
            ORDER BY m.createdAt ASC, m.id ASC
            """)
    List<CommunityMessage> findDetailedByIdIn(@Param("ids") Collection<Long> ids);

    interface NearbyMessageProjection {
        Long getMessageId();
        Double getDistanceMeters();
    }
}
