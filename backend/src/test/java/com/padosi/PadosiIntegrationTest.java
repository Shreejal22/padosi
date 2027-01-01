package com.padosi;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class PadosiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void fullNeighbourhoodGroupOrderLifecycleAndMetrics() throws Exception {
        // 1. Register three users: two within 250 m, one 530 m away
        String hostToken = registerAndGetToken("Ananya Test", "ananya.it@padosi.local", "Tower A 402", 12.97180, 77.64120);
        String nearToken = registerAndGetToken("Rohan Test", "rohan.it@padosi.local", "Tower B 205", 12.97245, 77.64195);
        String farToken = registerAndGetToken("Farhan Test", "farhan.it@padosi.local", "18th Main", 12.97560, 77.64420);

        // Duplicate email rejected with 409
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Duplicate",
                                "email", "ananya.it@padosi.local",
                                "password", "secret123",
                                "apartmentLabel", "A1",
                                "neighbourhoodName", "Maple Residency",
                                "latitude", 12.97180,
                                "longitude", 77.64120
                        ))))
                .andExpect(status().isConflict());

        // /api/polls/mine requires authentication
        mockMvc.perform(get("/api/polls/mine"))
                .andExpect(status().isUnauthorized());

        // 2. Host creates a Blinkit group order (250 m radius, ₹199 min threshold)
        MvcResult createRes = mockMvc.perform(post("/api/polls")
                        .header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Evening Milk & Bread",
                                "platform", "BLINKIT",
                                "pickupSpot", "Tower A Lobby",
                                "radiusMeters", 250,
                                "feeSplitStrategy", "PROPORTIONAL",
                                "durationMinutes", 30
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andExpect(jsonPath("$.thresholdReached").value(false))
                .andReturn();

        long pollId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asLong();

        // 3. Nearby user sees the poll; far user does NOT see it within 250m
        mockMvc.perform(get("/api/polls/nearby")
                        .param("lat", "12.97245")
                        .param("lng", "77.64195")
                        .param("radiusMeters", "300"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(pollId));

        mockMvc.perform(get("/api/polls/nearby")
                        .param("lat", "12.97560")
                        .param("lng", "77.64420")
                        .param("radiusMeters", "300"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());

        // Far user cannot join outside radius
        mockMvc.perform(post("/api/polls/" + pollId + "/join")
                        .header("Authorization", "Bearer " + farToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dropNote\": \"Far gate\"}"))
                .andExpect(status().isBadRequest());

        // 4. Nearby user joins and adds item below threshold (₹120 < ₹199)
        mockMvc.perform(post("/api/polls/" + pollId + "/join")
                        .header("Authorization", "Bearer " + nearToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dropNote\": \"Tower B 205\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.participantCount").value(2));

        MvcResult hostItemRes = mockMvc.perform(post("/api/polls/" + pollId + "/cart/items")
                        .header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "itemName", "Milk 1L",
                                "quantity", 2,
                                "unitPrice", 60.00
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andExpect(jsonPath("$.feeBreakdown.totalCartAmount").value(120.0))
                .andReturn();

        JsonNode hostCartNode = objectMapper.readTree(hostItemRes.getResponse().getContentAsString());
        long hostItemId = hostCartNode.get("participants").get(0).get("items").get(0).get("id").asLong();

        // 5. Nearby neighbour adds ₹100 item -> crosses ₹199 threshold!
        MvcResult thresholdRes = mockMvc.perform(post("/api/polls/" + pollId + "/cart/items")
                        .header("Authorization", "Bearer " + nearToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "itemName", "Paneer 200g",
                                "quantity", 1,
                                "unitPrice", 100.00
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("THRESHOLD_MET"))
                .andExpect(jsonPath("$.thresholdReached").value(true))
                .andExpect(jsonPath("$.feeBreakdown.effectiveDeliveryFee").value(0.0))
                .andExpect(jsonPath("$.feeBreakdown.effectiveSmallCartFee").value(0.0))
                .andExpect(jsonPath("$.feeBreakdown.totalPoolFees").value(9.0))
                .andReturn();

        JsonNode metNode = objectMapper.readTree(thresholdRes.getResponse().getContentAsString());
        long nearItemId = metNode.get("participants").get(1).get("items").get(0).get("id").asLong();
        long nearParticipantId = metNode.get("participants").get(1).get("participantId").asLong();

        // Non-host cannot delete host's item (403)
        mockMvc.perform(delete("/api/polls/" + pollId + "/cart/items/" + hostItemId)
                        .header("Authorization", "Bearer " + nearToken))
                .andExpect(status().isForbidden());

        // Removing near item reverts THRESHOLD_MET -> OPEN
        mockMvc.perform(delete("/api/polls/" + pollId + "/cart/items/" + nearItemId)
                        .header("Authorization", "Bearer " + nearToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andExpect(jsonPath("$.thresholdReached").value(false));

        // Re-adding via quantity edit on host item crosses threshold again
        mockMvc.perform(patch("/api/polls/" + pollId + "/cart/items/" + hostItemId)
                        .header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "quantity", 4,
                                "notes", "Extra packs"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("THRESHOLD_MET"))
                .andExpect(jsonPath("$.thresholdReached").value(true));

        // 6. Post coordination note
        mockMvc.perform(post("/api/polls/" + pollId + "/notes")
                        .header("Authorization", "Bearer " + nearToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\": \"On my way down!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.notes[0].message").value("On my way down!"));

        // 7. Host locks, orders, settles payment, and delivers
        mockMvc.perform(patch("/api/polls/" + pollId + "/status")
                        .header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"LOCKED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("LOCKED"));

        mockMvc.perform(patch("/api/polls/" + pollId + "/status")
                        .header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"ORDERED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ORDERED"));

        mockMvc.perform(patch("/api/polls/" + pollId + "/participants/" + nearParticipantId + "/settlement")
                        .header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"settled\": true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.participants[1].settled").value(true));

        mockMvc.perform(patch("/api/polls/" + pollId + "/status")
                        .header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"DELIVERED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DELIVERED"));

        // 8. User's polls and metrics reflect the completed threshold-met order
        mockMvc.perform(get("/api/polls/mine")
                        .header("Authorization", "Bearer " + nearToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(pollId));

        MvcResult metricsRes = mockMvc.perform(get("/api/metrics"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalPollsStarted").value(1))
                .andExpect(jsonPath("$.pollsReachedThreshold").value(1))
                .andExpect(jsonPath("$.thresholdConversionRatePct").value(100.0))
                .andReturn();

        JsonNode metricsNode = objectMapper.readTree(metricsRes.getResponse().getContentAsString());
        assertThat(metricsNode.get("totalPooledGmv").asDouble()).isEqualTo(240.0);

        // 9. Update location endpoint works
        mockMvc.perform(put("/api/auth/location")
                        .header("Authorization", "Bearer " + farToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "apartmentLabel", "Tower C 101",
                                "neighbourhoodName", "Maple Residency",
                                "latitude", 12.97190,
                                "longitude", 77.64130
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.apartmentLabel").value("Tower C 101"));

        // 10. Community chat + 10 m radius order announcement
        mockMvc.perform(post("/api/community/messages")
                        .header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "message", "Ordering Zepto from Flat 402 right now, neighbours on my floor can join!",
                                "newPoll", Map.of(
                                        "title", "Floor 4 Quick Zepto",
                                        "platform", "ZEPTO",
                                        "pickupSpot", "Flat 402",
                                        "radiusMeters", 10,
                                        "feeSplitStrategy", "EQUAL",
                                        "durationMinutes", 15
                                )
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.linkedPoll.radiusMeters").value(10));

        // Same location sees it within 10 m; 110 m neighbour does not see it at 10 m
        mockMvc.perform(get("/api/community/messages")
                        .param("lat", "12.97180")
                        .param("lng", "77.64120")
                        .param("radiusMeters", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].linkedPoll.title").value("Floor 4 Quick Zepto"));

        mockMvc.perform(get("/api/community/messages")
                        .param("lat", "12.97245")
                        .param("lng", "77.64195")
                        .param("radiusMeters", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());

        // 11. Google Auth + host UPI payment details + host item checklist confirmation
        MvcResult googleRes = mockMvc.perform(post("/api/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "resident.google@gmail.com",
                                "fullName", "Google Resident",
                                "apartmentLabel", "Room 105 · RV Coliving PG",
                                "neighbourhoodName", "Mailsandra, Bengaluru",
                                "latitude", 12.923365,
                                "longitude", 77.501078
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.authProvider").value("GOOGLE"))
                .andReturn();
        String googleToken = objectMapper.readTree(googleRes.getResponse().getContentAsString()).get("token").asText();

        MvcResult gPollRes = mockMvc.perform(post("/api/polls")
                        .header("Authorization", "Bearer " + googleToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "RV PG Midnight Blinkit",
                                "platform", "BLINKIT",
                                "pickupSpot", "Room 105 · RV Coliving PG",
                                "radiusMeters", 200,
                                "hostUpiId", "googleresident@okicici",
                                "hostUpiName", "Google Resident"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.hostUpiId").value("googleresident@okicici"))
                .andReturn();
        long gPollId = objectMapper.readTree(gPollRes.getResponse().getContentAsString()).get("id").asLong();

        // Another Mailsandra resident requests an item -> starts as REQUESTED, then host marks ADDED_BY_HOST
        String reqToken = registerAndGetToken("PG Neighbour", "pg.neighbour@padosi.local", "Room 106", 12.923400, 77.501100);
        MvcResult reqItemRes = mockMvc.perform(post("/api/polls/" + gPollId + "/cart/items")
                        .header("Authorization", "Bearer " + reqToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "itemName", "Maggi Cup Noodles",
                                "quantity", 2,
                                "unitPrice", 50.00
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.participants[1].items[0].hostStatus").value("REQUESTED"))
                .andReturn();
        long reqItemId = objectMapper.readTree(reqItemRes.getResponse().getContentAsString())
                .get("participants").get(1).get("items").get(0).get("id").asLong();

        mockMvc.perform(patch("/api/polls/" + gPollId + "/cart/items/" + reqItemId + "/host-status")
                        .header("Authorization", "Bearer " + googleToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"hostStatus\": \"ADDED_BY_HOST\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.participants[1].items[0].hostStatus").value("ADDED_BY_HOST"));

        mockMvc.perform(patch("/api/polls/" + gPollId + "/payment-details")
                        .header("Authorization", "Bearer " + googleToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "hostUpiId", "9845098450@ybl",
                                "hostUpiName", "Google Resident"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hostUpiId").value("9845098450@ybl"));
    }

    private String registerAndGetToken(String name, String email, String apt, double lat, double lng) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", name,
                                "email", email,
                                "password", "padosi123",
                                "apartmentLabel", apt,
                                "neighbourhoodName", "Maple Residency",
                                "latitude", lat,
                                "longitude", lng
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }
}
