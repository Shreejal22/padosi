package com.padosi.config;

import com.padosi.model.CartItem;
import com.padosi.model.CartItemHostStatus;
import com.padosi.model.CommunityMessage;
import com.padosi.model.FeeSplitStrategy;
import com.padosi.model.OrderPoll;
import com.padosi.model.PollNote;
import com.padosi.model.PollParticipant;
import com.padosi.model.PollStatus;
import com.padosi.model.QuickCommercePlatform;
import com.padosi.model.User;
import com.padosi.repository.CartItemRepository;
import com.padosi.repository.CommunityMessageRepository;
import com.padosi.repository.OrderPollRepository;
import com.padosi.repository.PollNoteRepository;
import com.padosi.repository.UserRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true", matchIfMissing = true)
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    public static final double RV_COLIVING_LAT = 12.923365;
    public static final double RV_COLIVING_LNG = 77.501078;

    private final UserRepository userRepository;
    private final OrderPollRepository orderPollRepository;
    private final CartItemRepository cartItemRepository;
    private final PollNoteRepository pollNoteRepository;
    private final CommunityMessageRepository communityMessageRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepository.count() == 0) {
            seedMailsandraUsersAndPolls();
        } else if (userRepository.findByEmailIgnoreCase("ananya.rvpg@padosi.local").isEmpty()) {
            // If an existing local DB has older sample data, add Mailsandra RV Coliving PG polls as well
            seedMailsandraUsersAndPolls();
        }
        if (communityMessageRepository.count() == 0 || communityMessageRepository.findAll().stream()
                .noneMatch(m -> Math.abs(m.getLatitude() - RV_COLIVING_LAT) < 0.01)) {
            seedMailsandraCommunityChat();
        }
    }

    private void seedMailsandraUsersAndPolls() {
        String defaultHash = passwordEncoder.encode("padosi123");

        User ananya = userRepository.save(User.builder()
                .fullName("Ananya Sharma")
                .email("ananya.rvpg@padosi.local")
                .passwordHash(defaultHash)
                .apartmentLabel("Room 204 · RV Coliving PG")
                .neighbourhoodName("Mailsandra, Bengaluru")
                .latitude(RV_COLIVING_LAT)
                .longitude(RV_COLIVING_LNG)
                .defaultUpiId("9845012345@ybl")
                .build());

        User rohan = userRepository.save(User.builder()
                .fullName("Rohan Kulkarni")
                .email("rohan.rvpg@padosi.local")
                .passwordHash(defaultHash)
                .apartmentLabel("Room 308 · RV Coliving PG")
                .neighbourhoodName("Mailsandra, Bengaluru")
                .latitude(12.923430)
                .longitude(77.501130)
                .defaultUpiId("rohan.k@okaxis")
                .build());

        User meera = userRepository.save(User.builder()
                .fullName("Meera Nair")
                .email("meera.rvpg@padosi.local")
                .passwordHash(defaultHash)
                .apartmentLabel("Block B 112 · Global City Rd")
                .neighbourhoodName("Mailsandra, Bengaluru")
                .latitude(12.922820)
                .longitude(77.501750)
                .defaultUpiId("meera.nair@okicici")
                .build());

        User kabir = userRepository.save(User.builder()
                .fullName("Kabir Verma")
                .email("kabir.rvpg@padosi.local")
                .passwordHash(defaultHash)
                .apartmentLabel("Flat 401 · Mailsandra Enclave")
                .neighbourhoodName("Mailsandra, Bengaluru")
                .latitude(12.924450)
                .longitude(77.499850)
                .defaultUpiId("9886123456@paytm")
                .build());

        userRepository.save(User.builder()
                .fullName("Farhan Ali")
                .email("farhan.rvpg@padosi.local")
                .passwordHash(defaultHash)
                .apartmentLabel("Near Pattanagere Metro Gate")
                .neighbourhoodName("Pattanagere, Bengaluru")
                .latitude(12.927800)
                .longitude(77.504200)
                .defaultUpiId("farhan.ali@oksbi")
                .build());

        Instant now = Instant.now();

        // 1. Right inside RV Coliving PG (~9 m away) - Blinkit OPEN
        OrderPoll blinkitOpen = buildPoll(
                rohan,
                "Late Night Chai, Milk & Maggi Run",
                QuickCommercePlatform.BLINKIT,
                "Rohan's room (Room 308 · RV Coliving PG)",
                250,
                FeeSplitStrategy.PROPORTIONAL,
                PollStatus.OPEN,
                false,
                null,
                "rohan.k@okaxis",
                "Rohan Kulkarni",
                now.minus(5, ChronoUnit.MINUTES),
                now.plus(25, ChronoUnit.MINUTES)
        );
        PollParticipant p1Rohan = addParticipant(blinkitOpen, rohan, "Host · Room 308", false, null);
        PollParticipant p1Meera = addParticipant(blinkitOpen, meera, "Will walk over from Block B", false, null);
        orderPollRepository.save(blinkitOpen);
        cartItemRepository.saveAll(List.of(
                item(p1Rohan, "Nandini Toned Milk (1 L)", 1, "54.00", "Blue pack", CartItemHostStatus.ADDED_BY_HOST),
                item(p1Rohan, "Maggi 4-Pack Masala", 1, "56.00", null, CartItemHostStatus.ADDED_BY_HOST),
                item(p1Meera, "Ginger & Fresh Coriander", 1, "32.00", "Small bunch", CartItemHostStatus.REQUESTED)
        ));
        pollNoteRepository.saveAll(List.of(
                note(blinkitOpen, rohan, "Ordering on Blinkit in 20 mins — add what you need and collect from Room 308!", now.minus(4, ChronoUnit.MINUTES)),
                note(blinkitOpen, meera, "Requested ginger & coriander! Will pay via your UPI once you add it.", now.minus(2, ChronoUnit.MINUTES))
        ));

        // 2. ~95 m away in Mailsandra - Zepto THRESHOLD_MET
        OrderPoll zeptoMet = buildPoll(
                meera,
                "PG Snacks, Curd & Cold Brew",
                QuickCommercePlatform.ZEPTO,
                "Meera's place (Block B 112 · Mailsandra)",
                300,
                FeeSplitStrategy.EQUAL,
                PollStatus.THRESHOLD_MET,
                true,
                now.minus(4, ChronoUnit.MINUTES),
                "meera.nair@okicici",
                "Meera Nair",
                now.minus(11, ChronoUnit.MINUTES),
                now.plus(18, ChronoUnit.MINUTES)
        );
        PollParticipant p2Meera = addParticipant(zeptoMet, meera, "Host · Block B 112", false, null);
        PollParticipant p2Ananya = addParticipant(zeptoMet, ananya, "Room 204 · RV Coliving", false, null);
        PollParticipant p2Kabir = addParticipant(zeptoMet, kabir, "Flat 401 · Mailsandra Enclave", false, null);
        orderPollRepository.save(zeptoMet);
        cartItemRepository.saveAll(List.of(
                item(p2Meera, "Classic Salted Chips (2x)", 2, "40.00", null, CartItemHostStatus.ADDED_BY_HOST),
                item(p2Meera, "Amul Masti Curd (400 g)", 1, "35.00", null, CartItemHostStatus.ADDED_BY_HOST),
                item(p2Ananya, "Farm Fresh Eggs (6 pcs)", 1, "58.00", null, CartItemHostStatus.ADDED_BY_HOST),
                item(p2Kabir, "Nescafe Cold Coffee", 2, "45.00", "Chilled", CartItemHostStatus.REQUESTED)
        ));
        pollNoteRepository.saveAll(List.of(
                note(zeptoMet, meera, "Free delivery unlocked! Pay via UPI (meera.nair@okicici) and walk over to Block B 112.", now.minus(4, ChronoUnit.MINUTES)),
                note(zeptoMet, ananya, "Awesome, thanks for hosting Meera!", now.minus(3, ChronoUnit.MINUTES))
        ));

        // 3. ~180 m away - Swiggy Instamart OPEN
        OrderPoll instamartOpen = buildPoll(
                kabir,
                "Breakfast Fruits, Bread & Paneer",
                QuickCommercePlatform.INSTAMART,
                "Kabir's flat (Flat 401 · Mailsandra Enclave)",
                350,
                FeeSplitStrategy.PROPORTIONAL,
                PollStatus.OPEN,
                false,
                null,
                "9886123456@paytm",
                "Kabir Verma",
                now.minus(3, ChronoUnit.MINUTES),
                now.plus(35, ChronoUnit.MINUTES)
        );
        PollParticipant p3Kabir = addParticipant(instamartOpen, kabir, "Host · Flat 401", false, null);
        orderPollRepository.save(instamartOpen);
        cartItemRepository.saveAll(List.of(
                item(p3Kabir, "Robusta Bananas (6 pcs)", 1, "45.00", "Semi-ripe", CartItemHostStatus.ADDED_BY_HOST),
                item(p3Kabir, "Malai Paneer (200 g)", 1, "90.00", null, CartItemHostStatus.ADDED_BY_HOST)
        ));

        // 4. Right at RV Coliving PG - BigBasket Now ORDERED (tracking UPI settlement)
        OrderPoll bbOrdered = buildPoll(
                ananya,
                "PG Weekly Essentials & Coffee",
                QuickCommercePlatform.BIGBASKET_NOW,
                "Ananya's room (Room 204 · RV Coliving PG)",
                300,
                FeeSplitStrategy.PROPORTIONAL,
                PollStatus.ORDERED,
                true,
                now.minus(19, ChronoUnit.MINUTES),
                "9845012345@ybl",
                "Ananya Sharma",
                now.minus(25, ChronoUnit.MINUTES),
                now.plus(5, ChronoUnit.MINUTES)
        );
        PollParticipant p4Ananya = addParticipant(bbOrdered, ananya, "Host · Room 204", true, now.minus(10, ChronoUnit.MINUTES));
        PollParticipant p4Rohan = addParticipant(bbOrdered, rohan, "Room 308", true, now.minus(5, ChronoUnit.MINUTES));
        PollParticipant p4Meera = addParticipant(bbOrdered, meera, "Block B 112", false, null);
        orderPollRepository.save(bbOrdered);
        cartItemRepository.saveAll(List.of(
                item(p4Ananya, "Aashirvaad Atta (5 kg)", 1, "245.00", null, CartItemHostStatus.ADDED_BY_HOST),
                item(p4Rohan, "Toor Dal (1 kg)", 1, "138.00", null, CartItemHostStatus.ADDED_BY_HOST),
                item(p4Meera, "Filter Coffee Powder (200 g)", 1, "115.00", null, CartItemHostStatus.ADDED_BY_HOST)
        ));
        pollNoteRepository.save(
                note(bbOrdered, ananya, "Order placed! Come to Room 204 in 10 mins to collect your bags.", now.minus(8, ChronoUnit.MINUTES))
        );

        // 5. Delivered Blinkit poll
        OrderPoll deliveredPoll = buildPoll(
                ananya,
                "Afternoon Veggies & Curd",
                QuickCommercePlatform.BLINKIT,
                "Room 204 · RV Coliving PG",
                250,
                FeeSplitStrategy.PROPORTIONAL,
                PollStatus.DELIVERED,
                true,
                now.minus(115, ChronoUnit.MINUTES),
                "9845012345@ybl",
                "Ananya Sharma",
                now.minus(122, ChronoUnit.MINUTES),
                now.minus(95, ChronoUnit.MINUTES)
        );
        PollParticipant p5Ananya = addParticipant(deliveredPoll, ananya, "Room 204", true, now.minus(80, ChronoUnit.MINUTES));
        PollParticipant p5Kabir = addParticipant(deliveredPoll, kabir, "Flat 401", true, now.minus(75, ChronoUnit.MINUTES));
        orderPollRepository.save(deliveredPoll);
        cartItemRepository.saveAll(List.of(
                item(p5Ananya, "Hybrid Tomatoes (1 kg)", 1, "58.00", null, CartItemHostStatus.ADDED_BY_HOST),
                item(p5Ananya, "Curd Tub (400 g)", 2, "38.00", null, CartItemHostStatus.ADDED_BY_HOST),
                item(p5Kabir, "Fresh Paneer (200 g)", 1, "92.00", null, CartItemHostStatus.ADDED_BY_HOST),
                item(p5Kabir, "Baby Spinach", 1, "35.00", null, CartItemHostStatus.ADDED_BY_HOST)
        ));

        // 6. Expired Zepto poll (for realistic conversion rate metric)
        OrderPoll expiredPoll = buildPoll(
                kabir,
                "Quick Stationery & Pens",
                QuickCommercePlatform.ZEPTO,
                "Flat 401 · Mailsandra Enclave",
                250,
                FeeSplitStrategy.EQUAL,
                PollStatus.EXPIRED,
                false,
                null,
                "9886123456@paytm",
                "Kabir Verma",
                now.minus(180, ChronoUnit.MINUTES),
                now.minus(150, ChronoUnit.MINUTES)
        );
        PollParticipant p6Kabir = addParticipant(expiredPoll, kabir, "Host · Flat 401", false, null);
        orderPollRepository.save(expiredPoll);
        cartItemRepository.save(item(p6Kabir, "Gel Pen Pack & Sticky Notes", 1, "95.00", null, CartItemHostStatus.ADDED_BY_HOST));
    }

    private void seedMailsandraCommunityChat() {
        User rohan = userRepository.findByEmailIgnoreCase("rohan.rvpg@padosi.local").orElse(null);
        User meera = userRepository.findByEmailIgnoreCase("meera.rvpg@padosi.local").orElse(null);
        User ananya = userRepository.findByEmailIgnoreCase("ananya.rvpg@padosi.local").orElse(null);
        User kabir = userRepository.findByEmailIgnoreCase("kabir.rvpg@padosi.local").orElse(null);
        if (rohan == null || meera == null || ananya == null || kabir == null) {
            return;
        }

        List<OrderPoll> polls = orderPollRepository.findAll();
        OrderPoll blinkitOpen = polls.stream()
                .filter(p -> p.getCreator().getId().equals(rohan.getId()) && p.getPlatform() == QuickCommercePlatform.BLINKIT)
                .findFirst()
                .orElse(null);
        OrderPoll zeptoMet = polls.stream()
                .filter(p -> p.getCreator().getId().equals(meera.getId()) && p.getPlatform() == QuickCommercePlatform.ZEPTO)
                .findFirst()
                .orElse(null);

        Instant now = Instant.now();
        communityMessageRepository.saveAll(List.of(
                CommunityMessage.builder()
                        .user(rohan)
                        .linkedPoll(blinkitOpen)
                        .message("Hey RV Coliving folks! Ordering Blinkit in 20 mins from Room 308. Add what you want me to include and walk over to collect when it arrives!")
                        .latitude(rohan.getLatitude())
                        .longitude(rohan.getLongitude())
                        .createdAt(now.minus(9, ChronoUnit.MINUTES))
                        .build(),
                CommunityMessage.builder()
                        .user(meera)
                        .linkedPoll(zeptoMet)
                        .message("Zepto snacks & cold coffee basket at Block B 112 already unlocked free delivery! Request your items before I check out — UPI QR is inside the order.")
                        .latitude(meera.getLatitude())
                        .longitude(meera.getLongitude())
                        .createdAt(now.minus(6, ChronoUnit.MINUTES))
                        .build(),
                CommunityMessage.builder()
                        .user(ananya)
                        .message("BigBasket order is on the way to Room 204 at RV Coliving PG. Rohan & Meera, you can come collect in ~10 mins!")
                        .latitude(ananya.getLatitude())
                        .longitude(ananya.getLongitude())
                        .createdAt(now.minus(3, ChronoUnit.MINUTES))
                        .build(),
                CommunityMessage.builder()
                        .user(kabir)
                        .message("Also doing a morning fruit & paneer run on Instamart from Mailsandra Enclave if anyone nearby needs breakfast groceries.")
                        .latitude(kabir.getLatitude())
                        .longitude(kabir.getLongitude())
                        .createdAt(now.minus(1, ChronoUnit.MINUTES))
                        .build()
        ));
    }

    private OrderPoll buildPoll(
            User creator,
            String title,
            QuickCommercePlatform platform,
            String pickupSpot,
            int radiusMeters,
            FeeSplitStrategy strategy,
            PollStatus status,
            boolean thresholdReached,
            Instant thresholdReachedAt,
            String hostUpiId,
            String hostUpiName,
            Instant createdAt,
            Instant expiresAt
    ) {
        return OrderPoll.builder()
                .creator(creator)
                .title(title)
                .platform(platform)
                .neighbourhoodName(creator.getNeighbourhoodName())
                .pickupSpot(pickupSpot)
                .latitude(creator.getLatitude())
                .longitude(creator.getLongitude())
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
                .hostUpiId(hostUpiId)
                .hostUpiName(hostUpiName)
                .createdAt(createdAt)
                .updatedAt(createdAt)
                .expiresAt(expiresAt)
                .build();
    }

    private PollParticipant addParticipant(
            OrderPoll poll,
            User user,
            String dropNote,
            boolean settled,
            Instant settledAt
    ) {
        PollParticipant participant = PollParticipant.builder()
                .poll(poll)
                .user(user)
                .dropNote(dropNote)
                .settled(settled)
                .settledAt(settledAt)
                .build();
        poll.getParticipants().add(participant);
        return participant;
    }

    private CartItem item(
            PollParticipant participant,
            String name,
            int qty,
            String price,
            String notes,
            CartItemHostStatus hostStatus
    ) {
        return CartItem.builder()
                .participant(participant)
                .itemName(name)
                .quantity(qty)
                .unitPrice(new BigDecimal(price))
                .notes(notes)
                .hostStatus(hostStatus)
                .build();
    }

    private PollNote note(OrderPoll poll, User user, String message, Instant createdAt) {
        return PollNote.builder()
                .poll(poll)
                .user(user)
                .message(message)
                .createdAt(createdAt)
                .build();
    }
}
