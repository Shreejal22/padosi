package com.padosi.service;

import com.padosi.dto.PollDtos.CreatePollRequest;
import com.padosi.dto.PollDtos.JoinPollRequest;
import com.padosi.dto.PollDtos.PollEventMessage;
import com.padosi.dto.PollDtos.PollNoteResponse;
import com.padosi.dto.PollDtos.PollResponse;
import com.padosi.dto.PollDtos.UpdatePaymentDetailsRequest;
import com.padosi.exception.ApiException;
import com.padosi.model.CartItem;
import com.padosi.model.CartItemHostStatus;
import com.padosi.model.FeeSplitStrategy;
import com.padosi.model.OrderPoll;
import com.padosi.model.PollNote;
import com.padosi.model.PollParticipant;
import com.padosi.model.PollStatus;
import com.padosi.model.QuickCommercePlatform;
import com.padosi.model.User;
import com.padosi.repository.CartItemRepository;
import com.padosi.repository.OrderPollRepository;
import com.padosi.repository.OrderPollRepository.NearbyPollProjection;
import com.padosi.repository.PollNoteRepository;
import com.padosi.repository.PollParticipantRepository;
import com.padosi.repository.UserRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class PollService {

    private static final List<String> ACTIVE_RADAR_STATUSES = List.of(
            PollStatus.OPEN.name(),
            PollStatus.THRESHOLD_MET.name(),
            PollStatus.LOCKED.name(),
            PollStatus.ORDERED.name()
    );

    private final OrderPollRepository orderPollRepository;
    private final PollParticipantRepository participantRepository;
    private final CartItemRepository cartItemRepository;
    private final PollNoteRepository pollNoteRepository;
    private final UserRepository userRepository;
    private final AuthService authService;
    private final FeeSplitService feeSplitService;
    private final SimpMessagingTemplate messagingTemplate;

    @Transactional
    public PollResponse createPoll(Long userId, CreatePollRequest request) {
        User creator = authService.findUser(userId);
        QuickCommercePlatform platform = request.platform();

        int radiusMeters = request.radiusMeters() != null ? request.radiusMeters() : 250;
        int durationMinutes = request.durationMinutes() != null ? request.durationMinutes() : 25;

        BigDecimal minThreshold = request.minOrderThreshold() != null
                ? request.minOrderThreshold()
                : platform.getDefaultMinThreshold();
        BigDecimal baseDeliveryFee = request.baseDeliveryFee() != null
                ? request.baseDeliveryFee()
                : platform.getDefaultBaseDeliveryFee();
        BigDecimal smallCartFee = request.smallCartFee() != null
                ? request.smallCartFee()
                : platform.getDefaultSmallCartFee();
        BigDecimal platformFee = request.platformFee() != null
                ? request.platformFee()
                : platform.getDefaultPlatformFee();

        String hostUpiId = cleanBlank(request.hostUpiId()) != null
                ? cleanBlank(request.hostUpiId())
                : creator.getDefaultUpiId();
        String hostUpiName = cleanBlank(request.hostUpiName()) != null
                ? cleanBlank(request.hostUpiName())
                : creator.getFullName();
        String hostQrImageUrl = cleanBlank(request.hostQrImageUrl());

        OrderPoll poll = OrderPoll.builder()
                .creator(creator)
                .title(request.title().trim())
                .platform(platform)
                .neighbourhoodName(creator.getNeighbourhoodName())
                .pickupSpot(request.pickupSpot().trim())
                .latitude(creator.getLatitude())
                .longitude(creator.getLongitude())
                .radiusMeters(radiusMeters)
                .minOrderThreshold(minThreshold)
                .baseDeliveryFee(baseDeliveryFee)
                .smallCartFee(smallCartFee)
                .platformFee(platformFee)
                .freeDeliveryAboveThreshold(request.freeDeliveryAboveThreshold() == null || request.freeDeliveryAboveThreshold())
                .feeSplitStrategy(request.feeSplitStrategy() != null ? request.feeSplitStrategy() : FeeSplitStrategy.PROPORTIONAL)
                .status(PollStatus.OPEN)
                .thresholdReached(false)
                .expiresAt(Instant.now().plus(durationMinutes, ChronoUnit.MINUTES))
                .hostUpiId(hostUpiId)
                .hostUpiName(hostUpiName)
                .hostQrImageUrl(hostQrImageUrl)
                .build();

        PollParticipant creatorParticipant = PollParticipant.builder()
                .poll(poll)
                .user(creator)
                .dropNote(creator.getApartmentLabel())
                .build();
        poll.getParticipants().add(creatorParticipant);

        OrderPoll saved = orderPollRepository.save(poll);
        PollResponse response = buildResponse(saved, Map.of(), List.of(), 0.0);
        broadcastEvent("POLL_CREATED", response, creator.getFullName(),
                creator.getFullName() + " started a " + platform.getDisplayName() + " group order nearby");
        return response;
    }

    @Transactional(readOnly = true)
    public List<PollResponse> findNearbyPolls(double latitude, double longitude, int radiusMeters, boolean includeAllStatuses) {
        double clampedRadius = Math.max(10, Math.min(2000, radiusMeters));
        GeoDistanceUtil.BoundingBox box = GeoDistanceUtil.boundingBox(latitude, longitude, clampedRadius);

        List<String> statuses = includeAllStatuses
                ? List.of(
                        PollStatus.OPEN.name(),
                        PollStatus.THRESHOLD_MET.name(),
                        PollStatus.LOCKED.name(),
                        PollStatus.ORDERED.name(),
                        PollStatus.DELIVERED.name(),
                        PollStatus.EXPIRED.name()
                )
                : ACTIVE_RADAR_STATUSES;

        List<NearbyPollProjection> projections = orderPollRepository.findNearbyPollIds(
                latitude, longitude,
                box.minLat(), box.maxLat(),
                box.minLng(), box.maxLng(),
                clampedRadius,
                statuses
        );

        if (projections.isEmpty()) {
            return List.of();
        }

        Map<Long, Double> distanceMap = new LinkedHashMap<>();
        List<Long> orderedIds = new ArrayList<>(projections.size());
        for (NearbyPollProjection proj : projections) {
            orderedIds.add(proj.getPollId());
            distanceMap.put(proj.getPollId(), Math.round(proj.getDistanceMeters() * 10.0) / 10.0);
        }

        Map<Long, OrderPoll> pollsById = orderPollRepository.findDetailedByIdIn(orderedIds).stream()
                .collect(Collectors.toMap(OrderPoll::getId, p -> p));
        Map<Long, Map<Long, List<CartItem>>> itemsByPoll = groupItemsByPollAndParticipant(orderedIds);
        Map<Long, List<PollNoteResponse>> notesByPoll = groupNotesByPoll(orderedIds);

        List<PollResponse> results = new ArrayList<>(orderedIds.size());
        for (Long pollId : orderedIds) {
            OrderPoll poll = pollsById.get(pollId);
            if (poll != null) {
                results.add(buildResponse(
                        poll,
                        itemsByPoll.getOrDefault(pollId, Map.of()),
                        notesByPoll.getOrDefault(pollId, List.of()),
                        distanceMap.get(pollId)
                ));
            }
        }
        return results;
    }

    @Transactional(readOnly = true)
    public List<PollResponse> findUserPolls(Long userId) {
        User user = authService.findUser(userId);
        List<Long> pollIds = orderPollRepository.findPollIdsForUser(userId);
        if (pollIds.isEmpty()) {
            return List.of();
        }

        List<OrderPoll> polls = orderPollRepository.findDetailedByIdIn(pollIds);
        Map<Long, Map<Long, List<CartItem>>> itemsByPoll = groupItemsByPollAndParticipant(pollIds);
        Map<Long, List<PollNoteResponse>> notesByPoll = groupNotesByPoll(pollIds);

        return polls.stream()
                .sorted(Comparator
                        .comparing((OrderPoll p) -> !p.getStatus().isActiveOnRadar())
                        .thenComparing(OrderPoll::getCreatedAt, Comparator.reverseOrder()))
                .map(poll -> {
                    double distance = GeoDistanceUtil.distanceMeters(
                            user.getLatitude(), user.getLongitude(),
                            poll.getLatitude(), poll.getLongitude()
                    );
                    return buildResponse(
                            poll,
                            itemsByPoll.getOrDefault(poll.getId(), Map.of()),
                            notesByPoll.getOrDefault(poll.getId(), List.of()),
                            distance
                    );
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public PollResponse getPoll(Long pollId, Double userLat, Double userLng) {
        OrderPoll poll = loadDetailedPoll(pollId);
        Double distance = (userLat != null && userLng != null)
                ? GeoDistanceUtil.distanceMeters(userLat, userLng, poll.getLatitude(), poll.getLongitude())
                : null;
        return buildResponse(poll, groupItemsByParticipant(pollId), listNotesForPoll(pollId), distance);
    }

    @Transactional
    public PollResponse joinPoll(Long pollId, Long userId, JoinPollRequest request) {
        OrderPoll poll = loadDetailedPoll(pollId);
        if (!poll.getStatus().isJoinable()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This group order is no longer accepting new neighbours");
        }
        if (poll.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This group order has expired");
        }

        User user = authService.findUser(userId);
        double distance = GeoDistanceUtil.distanceMeters(
                user.getLatitude(), user.getLongitude(),
                poll.getLatitude(), poll.getLongitude()
        );
        if (distance > poll.getRadiusMeters()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    String.format("You are %.0f m away, outside this order's %d m neighbourhood circle", distance, poll.getRadiusMeters()));
        }

        boolean alreadyJoined = poll.getParticipants().stream()
                .anyMatch(p -> p.getUser().getId().equals(userId));
        if (alreadyJoined) {
            return buildResponse(poll, groupItemsByParticipant(pollId), listNotesForPoll(pollId), distance);
        }

        String dropNote = (request != null && request.dropNote() != null && !request.dropNote().isBlank())
                ? request.dropNote().trim()
                : user.getApartmentLabel();

        PollParticipant participant = PollParticipant.builder()
                .poll(poll)
                .user(user)
                .dropNote(dropNote)
                .build();
        participantRepository.save(participant);
        poll.getParticipants().add(participant);

        PollResponse response = buildResponse(poll, groupItemsByParticipant(pollId), listNotesForPoll(pollId), distance);
        broadcastEvent("PARTICIPANT_JOINED", response, user.getFullName(),
                user.getFullName() + " joined the group order");
        return response;
    }

    @Transactional
    public PollResponse leavePoll(Long pollId, Long userId) {
        OrderPoll poll = loadDetailedPoll(pollId);
        if (!poll.getStatus().isJoinable()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot leave after the bag has been locked or ordered");
        }
        if (poll.getCreator().getId().equals(userId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "As the host, you can cancel the group order instead of leaving");
        }

        PollParticipant participant = participantRepository.findByPollIdAndUserId(pollId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "You are not part of this group order"));

        String leaverName = participant.getUser().getFullName();
        poll.getParticipants().remove(participant);
        participantRepository.delete(participant);
        participantRepository.flush();

        recomputeThresholdState(poll, groupItemsByParticipant(pollId));
        orderPollRepository.save(poll);

        PollResponse response = buildResponse(poll, groupItemsByParticipant(pollId), listNotesForPoll(pollId), null);
        broadcastEvent("PARTICIPANT_LEFT", response, leaverName,
                leaverName + " left the group order");
        return response;
    }

    @Transactional
    public PollResponse updateStatus(Long pollId, Long userId, PollStatus nextStatus) {
        OrderPoll poll = loadDetailedPoll(pollId);
        if (!poll.getCreator().getId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the host can update the order status");
        }

        validateStatusTransition(poll, nextStatus);
        PollStatus effectiveNext = nextStatus;
        if (poll.getStatus() == PollStatus.LOCKED && (nextStatus == PollStatus.OPEN || nextStatus == PollStatus.THRESHOLD_MET)) {
            effectiveNext = poll.isThresholdReached() ? PollStatus.THRESHOLD_MET : PollStatus.OPEN;
        }
        poll.setStatus(effectiveNext);
        orderPollRepository.save(poll);

        PollResponse response = buildResponse(poll, groupItemsByParticipant(pollId), listNotesForPoll(pollId), null);
        broadcastEvent("STATUS_UPDATED", response, poll.getCreator().getFullName(),
                statusSummary(effectiveNext));
        return response;
    }

    @Transactional
    public PollResponse updateSplitStrategy(Long pollId, Long userId, FeeSplitStrategy strategy) {
        OrderPoll poll = loadDetailedPoll(pollId);
        if (!poll.getCreator().getId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the host can change how fees are shared");
        }
        if (!poll.getStatus().isJoinable()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot change fee sharing after the bag is locked");
        }
        poll.setFeeSplitStrategy(strategy);
        orderPollRepository.save(poll);

        PollResponse response = buildResponse(poll, groupItemsByParticipant(pollId), listNotesForPoll(pollId), null);
        String summary = strategy == FeeSplitStrategy.PROPORTIONAL
                ? "Host switched fee split to share by basket size"
                : "Host switched fee split to equal shares";
        broadcastEvent("SPLIT_UPDATED", response, poll.getCreator().getFullName(), summary);
        return response;
    }

    @Transactional
    public PollResponse updateDropNote(Long pollId, Long userId, String dropNote) {
        OrderPoll poll = loadDetailedPoll(pollId);
        if (!poll.getStatus().isJoinable()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Drop-off notes cannot be edited after the bag is locked");
        }
        PollParticipant participant = participantRepository.findByPollIdAndUserId(pollId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Join the group order first to set a drop-off note"));

        String cleaned = (dropNote != null && !dropNote.isBlank())
                ? dropNote.trim()
                : participant.getUser().getApartmentLabel();
        participant.setDropNote(cleaned);
        participantRepository.save(participant);

        PollResponse response = buildResponse(poll, groupItemsByParticipant(pollId), listNotesForPoll(pollId), null);
        broadcastEvent("PARTICIPANT_UPDATED", response, participant.getUser().getFullName(),
                participant.getUser().getFullName() + " updated their pickup note");
        return response;
    }

    @Transactional
    public PollResponse updatePaymentDetails(Long pollId, Long hostUserId, UpdatePaymentDetailsRequest request) {
        OrderPoll poll = loadDetailedPoll(pollId);
        if (!poll.getCreator().getId().equals(hostUserId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the host can update UPI or QR payment details");
        }
        poll.setHostUpiId(cleanBlank(request.hostUpiId()));
        poll.setHostUpiName(cleanBlank(request.hostUpiName()) != null
                ? cleanBlank(request.hostUpiName())
                : poll.getCreator().getFullName());
        poll.setHostQrImageUrl(cleanBlank(request.hostQrImageUrl()));
        orderPollRepository.save(poll);

        PollResponse response = buildResponse(poll, groupItemsByParticipant(pollId), listNotesForPoll(pollId), null);
        broadcastEvent("PAYMENT_UPDATED", response, poll.getCreator().getFullName(),
                poll.getCreator().getFullName() + " updated payment details");
        return response;
    }

    @Transactional
    public PollResponse toggleSettlement(Long pollId, Long participantId, Long actorUserId, boolean settled) {
        OrderPoll poll = loadDetailedPoll(pollId);
        if (poll.getStatus() == PollStatus.CANCELLED || poll.getStatus() == PollStatus.EXPIRED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot update payment status on an inactive order");
        }

        PollParticipant target = poll.getParticipants().stream()
                .filter(p -> p.getId().equals(participantId))
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Neighbour not found in this order"));

        boolean isHost = poll.getCreator().getId().equals(actorUserId);
        boolean isSelf = target.getUser().getId().equals(actorUserId);
        if (!isHost && !isSelf) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the host or the paying neighbour can update payment status");
        }

        target.setSettled(settled);
        target.setSettledAt(settled ? Instant.now() : null);
        participantRepository.save(target);

        PollResponse response = buildResponse(poll, groupItemsByParticipant(pollId), listNotesForPoll(pollId), null);
        String summary = target.getUser().getFullName() + (settled ? "'s share marked as paid" : "'s share marked as pending");
        broadcastEvent("SETTLEMENT_UPDATED", response, target.getUser().getFullName(), summary);
        return response;
    }

    @Transactional
    public List<PollResponse> seedSamplePollsAround(double latitude, double longitude) {
        List<PollResponse> existing = findNearbyPolls(latitude, longitude, 350, false);
        if (!existing.isEmpty()) {
            return existing;
        }
        List<User> residents = userRepository.findAll();
        if (residents.isEmpty()) {
            return List.of();
        }
        User host1 = residents.get(0);
        User host2 = residents.size() > 1 ? residents.get(1) : host1;
        User host3 = residents.size() > 2 ? residents.get(2) : host1;

        Instant now = Instant.now();

        OrderPoll p1 = createSamplePoll(
                host1,
                "Late Night Chai, Milk & Maggi",
                QuickCommercePlatform.BLINKIT,
                "Room 204 · Ground Floor Lobby (10 m away)",
                latitude + 0.00007,
                longitude + 0.00005,
                250,
                FeeSplitStrategy.PROPORTIONAL,
                PollStatus.OPEN,
                false,
                null,
                "9845012345@ybl",
                host1.getFullName(),
                now.plus(24, ChronoUnit.MINUTES)
        );
        PollParticipant p1Host = PollParticipant.builder().poll(p1).user(host1).dropNote("Host · Room 204").build();
        p1.getParticipants().add(p1Host);
        orderPollRepository.save(p1);
        cartItemRepository.saveAll(List.of(
                CartItem.builder().participant(p1Host).itemName("Nandini Toned Milk (1 L)").quantity(1).unitPrice(new BigDecimal("54.00")).hostStatus(CartItemHostStatus.ADDED_BY_HOST).build(),
                CartItem.builder().participant(p1Host).itemName("Maggi 4-Pack").quantity(1).unitPrice(new BigDecimal("56.00")).hostStatus(CartItemHostStatus.ADDED_BY_HOST).build()
        ));

        OrderPoll p2 = createSamplePoll(
                host2,
                "PG Snacks, Curd & Cold Coffee",
                QuickCommercePlatform.ZEPTO,
                "Block B Gate · Near Warden Desk",
                latitude - 0.00045,
                longitude + 0.00040,
                300,
                FeeSplitStrategy.EQUAL,
                PollStatus.THRESHOLD_MET,
                true,
                now.minus(3, ChronoUnit.MINUTES),
                "rohan.rvpg@okaxis",
                host2.getFullName(),
                now.plus(18, ChronoUnit.MINUTES)
        );
        PollParticipant p2Host = PollParticipant.builder().poll(p2).user(host2).dropNote("Host · Room 308").build();
        PollParticipant p2Guest = PollParticipant.builder().poll(p2).user(host3).dropNote("Room 112 · Coming down").build();
        p2.getParticipants().addAll(List.of(p2Host, p2Guest));
        orderPollRepository.save(p2);
        cartItemRepository.saveAll(List.of(
                CartItem.builder().participant(p2Host).itemName("Lays Classic Salted (2x)").quantity(2).unitPrice(new BigDecimal("40.00")).hostStatus(CartItemHostStatus.ADDED_BY_HOST).build(),
                CartItem.builder().participant(p2Host).itemName("Amul Masti Curd (400 g)").quantity(1).unitPrice(new BigDecimal("35.00")).hostStatus(CartItemHostStatus.ADDED_BY_HOST).build(),
                CartItem.builder().participant(p2Guest).itemName("Nescafe Iced Latte").quantity(2).unitPrice(new BigDecimal("45.00")).hostStatus(CartItemHostStatus.REQUESTED).notes("Chilled if available").build()
        ));

        OrderPoll p3 = createSamplePoll(
                host3,
                "Fresh Fruits, Eggs & Bread",
                QuickCommercePlatform.INSTAMART,
                "RV Coliving Main Entrance",
                latitude + 0.00090,
                longitude - 0.00075,
                350,
                FeeSplitStrategy.PROPORTIONAL,
                PollStatus.OPEN,
                false,
                null,
                "meera.mailsandra@okicici",
                host3.getFullName(),
                now.plus(35, ChronoUnit.MINUTES)
        );
        PollParticipant p3Host = PollParticipant.builder().poll(p3).user(host3).dropNote("Host · Room 112").build();
        p3.getParticipants().add(p3Host);
        orderPollRepository.save(p3);
        cartItemRepository.saveAll(List.of(
                CartItem.builder().participant(p3Host).itemName("Brown Bread Loaf").quantity(1).unitPrice(new BigDecimal("52.00")).hostStatus(CartItemHostStatus.ADDED_BY_HOST).build(),
                CartItem.builder().participant(p3Host).itemName("Farm Eggs (6 pcs)").quantity(1).unitPrice(new BigDecimal("58.00")).hostStatus(CartItemHostStatus.ADDED_BY_HOST).build()
        ));

        return findNearbyPolls(latitude, longitude, 500, false);
    }

    private OrderPoll createSamplePoll(
            User creator,
            String title,
            QuickCommercePlatform platform,
            String pickupSpot,
            double lat,
            double lng,
            int radiusMeters,
            FeeSplitStrategy strategy,
            PollStatus status,
            boolean thresholdReached,
            Instant thresholdReachedAt,
            String upiId,
            String upiName,
            Instant expiresAt
    ) {
        return OrderPoll.builder()
                .creator(creator)
                .title(title)
                .platform(platform)
                .neighbourhoodName("Mailsandra, Bengaluru")
                .pickupSpot(pickupSpot)
                .latitude(lat)
                .longitude(lng)
                .radiusMeters(radiusMeters)
                .minOrderThreshold(platform.getDefaultMinThreshold())
                .baseDeliveryFee(platform.getDefaultBaseDeliveryFee())
                .smallCartFee(platform.getDefaultSmallCartFee())
                .platformFee(platform.getDefaultPlatformFee())
                .freeDeliveryAboveThreshold(true)
                .feeSplitStrategy(strategy)
                .status(status)
                .thresholdReached(thresholdReached)
                .thresholdReachedAt(thresholdReachedAt)
                .hostUpiId(upiId)
                .hostUpiName(upiName)
                .expiresAt(expiresAt)
                .build();
    }

    private String cleanBlank(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }

    @Transactional
    public PollResponse addPollNote(Long pollId, Long userId, String message) {
        OrderPoll poll = loadDetailedPoll(pollId);
        if (poll.getStatus() == PollStatus.CANCELLED || poll.getStatus() == PollStatus.EXPIRED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot post messages to an ended order");
        }
        PollParticipant participant = participantRepository.findByPollIdAndUserId(pollId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Join this group order to send a note to neighbours"));

        PollNote note = PollNote.builder()
                .poll(poll)
                .user(participant.getUser())
                .message(message.trim())
                .build();
        pollNoteRepository.save(note);
        pollNoteRepository.flush();

        PollResponse response = buildResponse(poll, groupItemsByParticipant(pollId), listNotesForPoll(pollId), null);
        broadcastEvent("NOTE_ADDED", response, participant.getUser().getFullName(),
                participant.getUser().getFullName() + ": " + note.getMessage());
        return response;
    }

    public void recomputeThresholdState(OrderPoll poll, Map<Long, List<CartItem>> itemsByParticipant) {
        BigDecimal totalCart = itemsByParticipant.values().stream()
                .flatMap(List::stream)
                .map(CartItem::getLineTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        boolean met = totalCart.compareTo(poll.getMinOrderThreshold()) >= 0;
        if (met) {
            if (!poll.isThresholdReached()) {
                poll.setThresholdReached(true);
                poll.setThresholdReachedAt(Instant.now());
            }
            if (poll.getStatus() == PollStatus.OPEN) {
                poll.setStatus(PollStatus.THRESHOLD_MET);
            }
        } else if (poll.getStatus() == PollStatus.THRESHOLD_MET) {
            poll.setStatus(PollStatus.OPEN);
            poll.setThresholdReached(false);
            poll.setThresholdReachedAt(null);
        }
    }

    public OrderPoll loadDetailedPoll(Long pollId) {
        return orderPollRepository.findDetailedById(pollId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Group order not found"));
    }

    public Map<Long, List<CartItem>> groupItemsByParticipant(Long pollId) {
        return cartItemRepository.findByPollId(pollId).stream()
                .collect(Collectors.groupingBy(ci -> ci.getParticipant().getId()));
    }

    public Map<Long, Map<Long, List<CartItem>>> groupItemsByPollAndParticipant(List<Long> pollIds) {
        if (pollIds.isEmpty()) {
            return Map.of();
        }
        return cartItemRepository.findByPollIdIn(pollIds).stream()
                .collect(Collectors.groupingBy(
                        ci -> ci.getParticipant().getPoll().getId(),
                        Collectors.groupingBy(ci -> ci.getParticipant().getId())
                ));
    }

    public List<PollNoteResponse> listNotesForPoll(Long pollId) {
        return pollNoteRepository.findByPollId(pollId).stream()
                .map(this::toNoteResponse)
                .toList();
    }

    public Map<Long, List<PollNoteResponse>> groupNotesByPoll(List<Long> pollIds) {
        if (pollIds.isEmpty()) {
            return Map.of();
        }
        return pollNoteRepository.findByPollIdIn(pollIds).stream()
                .collect(Collectors.groupingBy(
                        pn -> pn.getPoll().getId(),
                        Collectors.mapping(this::toNoteResponse, Collectors.toList())
                ));
    }

    public PollResponse buildResponse(OrderPoll poll, Map<Long, List<CartItem>> itemsByParticipant, Double distanceMeters) {
        return feeSplitService.buildPollResponse(poll, itemsByParticipant, List.of(), distanceMeters);
    }

    public PollResponse buildResponse(
            OrderPoll poll,
            Map<Long, List<CartItem>> itemsByParticipant,
            List<PollNoteResponse> notes,
            Double distanceMeters
    ) {
        return feeSplitService.buildPollResponse(poll, itemsByParticipant, notes, distanceMeters);
    }

    public void broadcastEvent(String eventType, PollResponse pollResponse, String actorName, String summary) {
        PollEventMessage event = new PollEventMessage(
                eventType,
                pollResponse.id(),
                actorName,
                summary,
                pollResponse,
                Instant.now()
        );
        messagingTemplate.convertAndSend("/topic/polls/" + pollResponse.id(), event);
        messagingTemplate.convertAndSend("/topic/polls/nearby", event);
    }

    private PollNoteResponse toNoteResponse(PollNote note) {
        return new PollNoteResponse(
                note.getId(),
                note.getUser().getId(),
                note.getUser().getFullName(),
                note.getUser().getApartmentLabel(),
                note.getMessage(),
                note.getCreatedAt()
        );
    }

    private void validateStatusTransition(OrderPoll poll, PollStatus next) {
        PollStatus current = poll.getStatus();
        if (current == next) {
            return;
        }
        boolean valid = switch (current) {
            case OPEN, THRESHOLD_MET -> next == PollStatus.LOCKED || next == PollStatus.ORDERED || next == PollStatus.CANCELLED;
            case LOCKED -> next == PollStatus.ORDERED
                    || next == PollStatus.OPEN
                    || (next == PollStatus.THRESHOLD_MET && poll.isThresholdReached())
                    || next == PollStatus.CANCELLED;
            case ORDERED -> next == PollStatus.DELIVERED;
            case DELIVERED, EXPIRED, CANCELLED -> false;
        };
        if (!valid) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "This order cannot move from " + current + " to " + next);
        }
    }

    private String statusSummary(PollStatus status) {
        return switch (status) {
            case OPEN -> "Bag reopened for neighbour items";
            case THRESHOLD_MET -> "Minimum order goal reached!";
            case LOCKED -> "Host locked the bag and is preparing to order";
            case ORDERED -> "Order placed! Waiting for delivery";
            case DELIVERED -> "Order delivered — ready for pickup";
            case EXPIRED -> "Time ran out for this group order";
            case CANCELLED -> "Host cancelled this group order";
        };
    }
}
