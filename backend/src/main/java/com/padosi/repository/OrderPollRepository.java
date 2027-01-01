package com.padosi.repository;

import com.padosi.model.OrderPoll;
import com.padosi.model.PollStatus;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OrderPollRepository extends JpaRepository<OrderPoll, Long> {

    @Query("""
            SELECT DISTINCT p
            FROM OrderPoll p
            JOIN FETCH p.creator
            LEFT JOIN FETCH p.participants part
            LEFT JOIN FETCH part.user
            WHERE p.id = :pollId
            """)
    Optional<OrderPoll> findDetailedById(@Param("pollId") Long pollId);

    @Query("""
            SELECT DISTINCT p
            FROM OrderPoll p
            JOIN FETCH p.creator
            LEFT JOIN FETCH p.participants part
            LEFT JOIN FETCH part.user
            WHERE p.id IN :pollIds
            """)
    List<OrderPoll> findDetailedByIdIn(@Param("pollIds") Collection<Long> pollIds);

    @Query(value = """
            SELECT p.id AS pollId,
                   (6371000.0 * ACOS(LEAST(1.0, GREATEST(-1.0,
                       COS(RADIANS(:lat)) * COS(RADIANS(p.latitude)) * COS(RADIANS(p.longitude) - RADIANS(:lng))
                       + SIN(RADIANS(:lat)) * SIN(RADIANS(p.latitude))
                   )))) AS distanceMeters
            FROM order_polls p
            WHERE p.latitude BETWEEN :minLat AND :maxLat
              AND p.longitude BETWEEN :minLng AND :maxLng
              AND p.status IN (:statuses)
              AND (6371000.0 * ACOS(LEAST(1.0, GREATEST(-1.0,
                       COS(RADIANS(:lat)) * COS(RADIANS(p.latitude)) * COS(RADIANS(p.longitude) - RADIANS(:lng))
                       + SIN(RADIANS(:lat)) * SIN(RADIANS(p.latitude))
                   )))) <= LEAST(:maxRadiusMeters, p.radius_meters)
            ORDER BY distanceMeters ASC, p.created_at DESC
            """, nativeQuery = true)
    List<NearbyPollProjection> findNearbyPollIds(
            @Param("lat") double lat,
            @Param("lng") double lng,
            @Param("minLat") double minLat,
            @Param("maxLat") double maxLat,
            @Param("minLng") double minLng,
            @Param("maxLng") double maxLng,
            @Param("maxRadiusMeters") double maxRadiusMeters,
            @Param("statuses") List<String> statuses
    );

    @Query("""
            SELECT p
            FROM OrderPoll p
            WHERE p.status IN :statuses
              AND p.expiresAt <= :now
            """)
    List<OrderPoll> findExpiredActivePolls(
            @Param("statuses") Collection<PollStatus> statuses,
            @Param("now") Instant now
    );

    @Query("""
            SELECT DISTINCT p
            FROM OrderPoll p
            JOIN FETCH p.creator
            LEFT JOIN FETCH p.participants part
            LEFT JOIN FETCH part.user
            ORDER BY p.createdAt DESC
            """)
    List<OrderPoll> findAllDetailed();

    @Query("""
            SELECT DISTINCT p.id
            FROM OrderPoll p
            JOIN p.participants part
            WHERE part.user.id = :userId OR p.creator.id = :userId
            """)
    List<Long> findPollIdsForUser(@Param("userId") Long userId);

    interface NearbyPollProjection {
        Long getPollId();
        Double getDistanceMeters();
    }
}
