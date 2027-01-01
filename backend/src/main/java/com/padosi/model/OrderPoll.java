package com.padosi.model;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "order_polls")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@EqualsAndHashCode(of = "id")
public class OrderPoll {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "creator_id", nullable = false)
    private User creator;

    @Column(nullable = false, length = 160)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private QuickCommercePlatform platform;

    @Column(name = "neighbourhood_name", nullable = false, length = 120)
    private String neighbourhoodName;

    @Column(name = "pickup_spot", nullable = false, length = 180)
    private String pickupSpot;

    @Column(nullable = false)
    private Double latitude;

    @Column(nullable = false)
    private Double longitude;

    @Column(name = "radius_meters", nullable = false)
    @Builder.Default
    private Integer radiusMeters = 250;

    @Column(name = "min_order_threshold", nullable = false, precision = 10, scale = 2)
    private BigDecimal minOrderThreshold;

    @Column(name = "base_delivery_fee", nullable = false, precision = 10, scale = 2)
    private BigDecimal baseDeliveryFee;

    @Column(name = "small_cart_fee", nullable = false, precision = 10, scale = 2)
    private BigDecimal smallCartFee;

    @Column(name = "platform_fee", nullable = false, precision = 10, scale = 2)
    private BigDecimal platformFee;

    @Column(name = "free_delivery_above_threshold", nullable = false)
    @Builder.Default
    private boolean freeDeliveryAboveThreshold = true;

    @Enumerated(EnumType.STRING)
    @Column(name = "fee_split_strategy", nullable = false, length = 30)
    @Builder.Default
    private FeeSplitStrategy feeSplitStrategy = FeeSplitStrategy.PROPORTIONAL;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    @Builder.Default
    private PollStatus status = PollStatus.OPEN;

    @Column(name = "threshold_reached", nullable = false)
    @Builder.Default
    private boolean thresholdReached = false;

    @Column(name = "threshold_reached_at")
    private Instant thresholdReachedAt;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "host_upi_id", length = 120)
    private String hostUpiId;

    @Column(name = "host_upi_name", length = 120)
    private String hostUpiName;

    @Column(name = "host_qr_image_url", columnDefinition = "TEXT")
    private String hostQrImageUrl;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @OneToMany(mappedBy = "poll", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("joinedAt ASC, id ASC")
    @Builder.Default
    private List<PollParticipant> participants = new ArrayList<>();

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (createdAt == null) {
            createdAt = now;
        }
        if (updatedAt == null) {
            updatedAt = now;
        }
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }
}
