package com.padosi.service;

import com.padosi.dto.CommunityDtos.CommunityMessageResponse;
import com.padosi.dto.CommunityDtos.PostCommunityMessageRequest;
import com.padosi.dto.PollDtos.PollNoteResponse;
import com.padosi.dto.PollDtos.PollResponse;
import com.padosi.exception.ApiException;
import com.padosi.model.CartItem;
import com.padosi.model.CommunityMessage;
import com.padosi.model.OrderPoll;
import com.padosi.model.User;
import com.padosi.repository.CommunityMessageRepository;
import com.padosi.repository.CommunityMessageRepository.NearbyMessageProjection;
import com.padosi.repository.OrderPollRepository;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CommunityService {

    private final CommunityMessageRepository communityMessageRepository;
    private final OrderPollRepository orderPollRepository;
    private final AuthService authService;
    private final PollService pollService;
    private final SimpMessagingTemplate messagingTemplate;

    @Transactional(readOnly = true)
    public List<CommunityMessageResponse> findNearbyMessages(double lat, double lng, int radiusMeters) {
        double clampedRadius = Math.max(10, Math.min(2000, radiusMeters));
        GeoDistanceUtil.BoundingBox box = GeoDistanceUtil.boundingBox(lat, lng, clampedRadius);

        List<NearbyMessageProjection> projections = communityMessageRepository.findNearbyMessageIds(
                lat, lng,
                box.minLat(), box.maxLat(),
                box.minLng(), box.maxLng(),
                clampedRadius
        );
        if (projections.isEmpty()) {
            return List.of();
        }

        Map<Long, Double> distanceById = new HashMap<>();
        List<Long> ids = projections.stream()
                .peek(p -> distanceById.put(p.getMessageId(), Math.round(p.getDistanceMeters() * 10.0) / 10.0))
                .map(NearbyMessageProjection::getMessageId)
                .toList();

        List<CommunityMessage> messages = communityMessageRepository.findDetailedByIdIn(ids);
        List<Long> pollIds = messages.stream()
                .map(CommunityMessage::getLinkedPoll)
                .filter(Objects::nonNull)
                .map(OrderPoll::getId)
                .distinct()
                .toList();

        Map<Long, OrderPoll> detailedPolls = pollIds.isEmpty()
                ? Map.of()
                : orderPollRepository.findDetailedByIdIn(pollIds).stream()
                        .collect(Collectors.toMap(OrderPoll::getId, p -> p));
        Map<Long, Map<Long, List<CartItem>>> itemsByPoll = pollService.groupItemsByPollAndParticipant(pollIds);
        Map<Long, List<PollNoteResponse>> notesByPoll = pollService.groupNotesByPoll(pollIds);

        return messages.stream()
                .map(m -> {
                    PollResponse linked = null;
                    if (m.getLinkedPoll() != null) {
                        OrderPoll detailed = detailedPolls.get(m.getLinkedPoll().getId());
                        if (detailed != null) {
                            double pollDist = GeoDistanceUtil.distanceMeters(
                                    lat, lng, detailed.getLatitude(), detailed.getLongitude());
                            linked = pollService.buildResponse(
                                    detailed,
                                    itemsByPoll.getOrDefault(detailed.getId(), Map.of()),
                                    notesByPoll.getOrDefault(detailed.getId(), List.of()),
                                    pollDist
                            );
                        }
                    }
                    return toResponse(m, distanceById.get(m.getId()), linked);
                })
                .toList();
    }

    @Transactional
    public CommunityMessageResponse postMessage(Long userId, PostCommunityMessageRequest request) {
        User author = authService.findUser(userId);
        OrderPoll linkedPoll = null;
        PollResponse linkedPollResponse = null;

        if (request.newPoll() != null) {
            linkedPollResponse = pollService.createPoll(userId, request.newPoll());
            linkedPoll = orderPollRepository.findById(linkedPollResponse.id()).orElse(null);
        } else if (request.linkedPollId() != null) {
            linkedPoll = pollService.loadDetailedPoll(request.linkedPollId());
            linkedPollResponse = pollService.buildResponse(
                    linkedPoll,
                    pollService.groupItemsByParticipant(linkedPoll.getId()),
                    pollService.listNotesForPoll(linkedPoll.getId()),
                    null
            );
        }

        CommunityMessage saved = communityMessageRepository.save(CommunityMessage.builder()
                .user(author)
                .linkedPoll(linkedPoll)
                .message(request.message().trim())
                .latitude(author.getLatitude())
                .longitude(author.getLongitude())
                .build());

        CommunityMessageResponse response = toResponse(saved, 0.0, linkedPollResponse);
        messagingTemplate.convertAndSend("/topic/community", response);
        return response;
    }

    private CommunityMessageResponse toResponse(
            CommunityMessage m,
            Double distanceMeters,
            PollResponse linkedPoll
    ) {
        return new CommunityMessageResponse(
                m.getId(),
                m.getUser().getId(),
                m.getUser().getFullName(),
                m.getUser().getApartmentLabel(),
                m.getUser().getNeighbourhoodName(),
                m.getLatitude(),
                m.getLongitude(),
                distanceMeters,
                m.getMessage(),
                linkedPoll,
                m.getCreatedAt()
        );
    }
}
