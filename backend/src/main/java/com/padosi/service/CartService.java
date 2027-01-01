package com.padosi.service;

import com.padosi.dto.CartDtos.AddCartItemRequest;
import com.padosi.dto.CartDtos.UpdateCartItemRequest;
import com.padosi.dto.PollDtos.PollResponse;
import com.padosi.exception.ApiException;
import com.padosi.model.CartItem;
import com.padosi.model.CartItemHostStatus;
import com.padosi.model.OrderPoll;
import com.padosi.model.PollParticipant;
import com.padosi.model.PollStatus;
import com.padosi.model.User;
import com.padosi.repository.CartItemRepository;
import com.padosi.repository.OrderPollRepository;
import com.padosi.repository.PollParticipantRepository;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CartService {

    private final CartItemRepository cartItemRepository;
    private final PollParticipantRepository participantRepository;
    private final OrderPollRepository orderPollRepository;
    private final PollService pollService;
    private final AuthService authService;

    @Transactional
    public PollResponse addItem(Long pollId, Long userId, AddCartItemRequest request) {
        OrderPoll poll = pollService.loadDetailedPoll(pollId);
        ensureCartEditable(poll);

        User user = authService.findUser(userId);
        PollParticipant participant = participantRepository.findByPollIdAndUserId(pollId, userId)
                .orElseGet(() -> {
                    double distance = GeoDistanceUtil.distanceMeters(
                            user.getLatitude(), user.getLongitude(),
                            poll.getLatitude(), poll.getLongitude()
                    );
                    if (distance > poll.getRadiusMeters()) {
                        throw new ApiException(HttpStatus.BAD_REQUEST,
                                String.format("You are %.0f m away, outside this order's %d m neighbourhood circle",
                                        distance, poll.getRadiusMeters()));
                    }
                    PollParticipant created = PollParticipant.builder()
                            .poll(poll)
                            .user(user)
                            .dropNote(user.getApartmentLabel())
                            .build();
                    PollParticipant saved = participantRepository.save(created);
                    poll.getParticipants().add(saved);
                    return saved;
                });

        CartItemHostStatus initialStatus = poll.getCreator().getId().equals(userId)
                ? CartItemHostStatus.ADDED_BY_HOST
                : CartItemHostStatus.REQUESTED;

        CartItem item = CartItem.builder()
                .participant(participant)
                .itemName(request.itemName().trim())
                .quantity(request.quantity())
                .unitPrice(request.unitPrice())
                .notes(request.notes() != null && !request.notes().isBlank() ? request.notes().trim() : null)
                .hostStatus(initialStatus)
                .build();
        cartItemRepository.save(item);
        cartItemRepository.flush();

        boolean previouslyReached = poll.isThresholdReached();
        Map<Long, List<CartItem>> grouped = pollService.groupItemsByParticipant(pollId);
        pollService.recomputeThresholdState(poll, grouped);
        orderPollRepository.save(poll);

        double distance = GeoDistanceUtil.distanceMeters(
                user.getLatitude(), user.getLongitude(),
                poll.getLatitude(), poll.getLongitude()
        );
        PollResponse response = pollService.buildResponse(
                poll, grouped, pollService.listNotesForPoll(pollId), distance);
        String eventType = (!previouslyReached && poll.isThresholdReached()) ? "THRESHOLD_MET" : "CART_UPDATED";
        String summary = (!previouslyReached && poll.isThresholdReached())
                ? user.getFullName() + " requested " + item.getItemName() + " and unlocked free delivery!"
                : user.getFullName() + " requested " + item.getQuantity() + "x " + item.getItemName();
        pollService.broadcastEvent(eventType, response, user.getFullName(), summary);
        return response;
    }

    @Transactional
    public PollResponse updateItem(Long pollId, Long itemId, Long userId, UpdateCartItemRequest request) {
        CartItem item = cartItemRepository.findDetailedById(itemId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Cart item not found"));

        if (!item.getParticipant().getPoll().getId().equals(pollId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Item does not belong to this group order");
        }
        if (!item.getParticipant().getUser().getId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only edit your own items");
        }

        OrderPoll poll = pollService.loadDetailedPoll(pollId);
        ensureCartEditable(poll);

        if (request.itemName() != null && !request.itemName().isBlank()) {
            item.setItemName(request.itemName().trim());
        }
        item.setQuantity(request.quantity());
        if (request.unitPrice() != null) {
            item.setUnitPrice(request.unitPrice());
        }
        if (request.notes() != null) {
            item.setNotes(request.notes().isBlank() ? null : request.notes().trim());
        }
        cartItemRepository.save(item);
        cartItemRepository.flush();

        boolean previouslyReached = poll.isThresholdReached();
        Map<Long, List<CartItem>> grouped = pollService.groupItemsByParticipant(pollId);
        pollService.recomputeThresholdState(poll, grouped);
        orderPollRepository.save(poll);

        User actor = item.getParticipant().getUser();
        PollResponse response = pollService.buildResponse(
                poll, grouped, pollService.listNotesForPoll(pollId), null);
        String eventType = (!previouslyReached && poll.isThresholdReached()) ? "THRESHOLD_MET" : "CART_UPDATED";
        String summary = (!previouslyReached && poll.isThresholdReached())
                ? actor.getFullName() + " updated " + item.getItemName() + " and unlocked free delivery!"
                : actor.getFullName() + " updated " + item.getItemName();
        pollService.broadcastEvent(eventType, response, actor.getFullName(), summary);
        return response;
    }

    @Transactional
    public PollResponse updateHostItemStatus(Long pollId, Long itemId, Long hostUserId, CartItemHostStatus hostStatus) {
        CartItem item = cartItemRepository.findDetailedById(itemId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Cart item not found"));

        if (!item.getParticipant().getPoll().getId().equals(pollId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Item does not belong to this group order");
        }

        OrderPoll poll = pollService.loadDetailedPoll(pollId);
        if (!poll.getCreator().getId().equals(hostUserId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the host can mark items as added or unavailable");
        }
        if (poll.getStatus() == PollStatus.CANCELLED || poll.getStatus() == PollStatus.EXPIRED || poll.getStatus() == PollStatus.DELIVERED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot update items after the order has ended");
        }

        item.setHostStatus(hostStatus);
        cartItemRepository.save(item);
        cartItemRepository.flush();

        Map<Long, List<CartItem>> grouped = pollService.groupItemsByParticipant(pollId);
        PollResponse response = pollService.buildResponse(
                poll, grouped, pollService.listNotesForPoll(pollId), null);
        String statusText = switch (hostStatus) {
            case ADDED_BY_HOST -> "Host added " + item.getItemName() + " to the store cart";
            case UNAVAILABLE -> "Host marked " + item.getItemName() + " as unavailable";
            case REQUESTED -> "Host marked " + item.getItemName() + " as pending";
        };
        pollService.broadcastEvent("CART_UPDATED", response, poll.getCreator().getFullName(), statusText);
        return response;
    }

    @Transactional
    public PollResponse removeItem(Long pollId, Long itemId, Long userId) {
        CartItem item = cartItemRepository.findDetailedById(itemId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Cart item not found"));

        if (!item.getParticipant().getPoll().getId().equals(pollId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Item does not belong to this group order");
        }
        if (!item.getParticipant().getUser().getId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only remove your own items");
        }

        OrderPoll poll = pollService.loadDetailedPoll(pollId);
        ensureCartEditable(poll);

        String itemName = item.getItemName();
        String actorName = item.getParticipant().getUser().getFullName();
        cartItemRepository.delete(item);
        cartItemRepository.flush();

        Map<Long, List<CartItem>> grouped = pollService.groupItemsByParticipant(pollId);
        pollService.recomputeThresholdState(poll, grouped);
        orderPollRepository.save(poll);

        PollResponse response = pollService.buildResponse(
                poll, grouped, pollService.listNotesForPoll(pollId), null);
        pollService.broadcastEvent("CART_UPDATED", response, actorName,
                actorName + " removed " + itemName);
        return response;
    }

    private void ensureCartEditable(OrderPoll poll) {
        if (!poll.getStatus().isJoinable()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Items cannot be changed because the bag is already locked");
        }
        if (poll.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This group order has expired");
        }
    }
}
