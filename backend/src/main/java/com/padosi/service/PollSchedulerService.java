package com.padosi.service;

import com.padosi.dto.PollDtos.PollResponse;
import com.padosi.model.OrderPoll;
import com.padosi.model.PollStatus;
import com.padosi.repository.OrderPollRepository;
import java.time.Instant;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class PollSchedulerService {

    private final OrderPollRepository orderPollRepository;
    private final PollService pollService;

    @Scheduled(fixedDelay = 30_000)
    @Transactional
    public void expireTimedOutPolls() {
        List<OrderPoll> expired = orderPollRepository.findExpiredActivePolls(
                List.of(PollStatus.OPEN, PollStatus.THRESHOLD_MET),
                Instant.now()
        );
        for (OrderPoll poll : expired) {
            poll.setStatus(PollStatus.EXPIRED);
            orderPollRepository.save(poll);
            OrderPoll detailed = pollService.loadDetailedPoll(poll.getId());
            PollResponse response = pollService.buildResponse(
                    detailed,
                    pollService.groupItemsByParticipant(poll.getId()),
                    pollService.listNotesForPoll(poll.getId()),
                    null
            );
            pollService.broadcastEvent("POLL_EXPIRED", response, "System",
                    "Order poll \"" + poll.getTitle() + "\" expired");
        }
    }
}
