package com.padosi;

import static org.assertj.core.api.Assertions.assertThat;

import com.padosi.config.DataSeeder;
import com.padosi.dto.MetricsDtos.MetricsResponse;
import com.padosi.dto.PollDtos.PollResponse;
import com.padosi.model.OrderPoll;
import com.padosi.model.PollStatus;
import com.padosi.model.QuickCommercePlatform;
import com.padosi.repository.OrderPollRepository;
import com.padosi.repository.UserRepository;
import com.padosi.service.MetricsService;
import com.padosi.service.PollSchedulerService;
import com.padosi.service.PollService;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class DataSeederAndSchedulerTest {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private OrderPollRepository orderPollRepository;

    @Autowired
    private com.padosi.repository.CartItemRepository cartItemRepository;

    @Autowired
    private com.padosi.repository.PollNoteRepository pollNoteRepository;

    @Autowired
    private com.padosi.repository.CommunityMessageRepository communityMessageRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private PollService pollService;

    @Autowired
    private MetricsService metricsService;

    @Autowired
    private PollSchedulerService schedulerService;

    @Test
    void seederPopulatesConsistentNeighbourhoodDataAndSchedulerExpiresPastPolls() {
        DataSeeder seeder = new DataSeeder(
                userRepository,
                orderPollRepository,
                cartItemRepository,
                pollNoteRepository,
                communityMessageRepository,
                passwordEncoder
        );
        seeder.run();
        // Idempotent second call
        seeder.run();

        assertThat(userRepository.count()).isEqualTo(5);
        List<PollResponse> nearbyAnanya = pollService.findNearbyPolls(
                DataSeeder.RV_COLIVING_LAT, DataSeeder.RV_COLIVING_LNG, 300, false);
        assertThat(nearbyAnanya).hasSize(4);

        MetricsResponse metrics = metricsService.computeMetrics();
        assertThat(metrics.totalPollsStarted()).isEqualTo(6);
        assertThat(metrics.pollsReachedThreshold()).isEqualTo(3);
        assertThat(metrics.thresholdConversionRatePct()).isEqualTo(50.0);

        // Make one open poll expired and verify scheduler transitions it
        OrderPoll openPoll = orderPollRepository.findAll().stream()
                .filter(p -> p.getStatus() == PollStatus.OPEN && p.getPlatform() == QuickCommercePlatform.INSTAMART)
                .findFirst()
                .orElseThrow();
        openPoll.setExpiresAt(Instant.now().minusSeconds(60));
        orderPollRepository.saveAndFlush(openPoll);

        schedulerService.expireTimedOutPolls();

        OrderPoll reloaded = orderPollRepository.findById(openPoll.getId()).orElseThrow();
        assertThat(reloaded.getStatus()).isEqualTo(PollStatus.EXPIRED);
    }
}
