package cn.studyroom;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.MockMvcPrint;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@EnabledIfEnvironmentVariable(named = "STUDYROOM_INTEGRATION", matches = "true")
@SpringBootTest(properties = {
    "spring.datasource.url=${STUDYROOM_TEST_DB_URL:jdbc:postgresql://127.0.0.1:5433/studyroom_java_test}",
    "studyroom.seed=false", "studyroom.scheduler-enabled=false"
})
@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
class CreditRosterIntegrationTest {
    @TestConfiguration
    static class TimeConfig {
        @Bean
        @Primary
        MinuteBookingIntegrationTest.TestClock creditRosterTestClock() {
            var time = new MinuteBookingIntegrationTest.TestClock();
            time.set(DAY.atTime(9, 0));
            return time;
        }
    }

    @Autowired Store db;
    @Autowired BookingService bookings;
    @Autowired OpeningScheduleService opening;
    @Autowired RestrictionWorkflow restrictions;
    @Autowired MinuteBookingIntegrationTest.TestClock clock;
    @Autowired MockMvc http;
    @Autowired ObjectMapper json;

    private static final String PASSWORD = "credit-roster-test-only-password";
    private static final LocalDate DAY = LocalDate.now(BookingPolicy.CAMPUS_ZONE).minusDays(1);
    private long admin;
    private long warningStudent;
    private long restrictedStudent;
    private long normalStudent;
    private long seat;
    private String adminToken;
    private String warningToken;

    @BeforeEach
    void fixture() throws Exception {
        TestDatabaseCleanup.clear(db);
        clock.set(DAY.atTime(9, 0));
        String hash = new BCryptPasswordEncoder().encode(PASSWORD);
        admin = account("202530001", "admin", hash);
        warningStudent = account("202500001", "student", hash);
        restrictedStudent = account("202500002", "student", hash);
        normalStudent = account("202500003", "student", hash);
        long room = db.insert("INSERT INTO rooms(name,seat_rows,seat_cols) VALUES('信誉名单测试空间',1,1)");
        opening.initializeDefaults(room);
        seat = db.insert("INSERT INTO seats(room_id,seat_no,row_no,col_no) VALUES(?,'01',1,1)", room);
        adminToken = login("202530001");
        warningToken = login("202500001");
    }

    @Test
    void rosterShowsOnlyBr15AutomaticRestrictionsAndExactNinetyPointWarnings() throws Exception {
        long warningReservation = book(warningStudent, "10:00", "10:30");
        long restrictedFirst = book(restrictedStudent, "11:00", "11:30");
        long restrictedSecond = book(restrictedStudent, "12:00", "12:30");

        abandon(warningStudent, warningReservation, DAY.atTime(10, 0));
        abandon(restrictedStudent, restrictedFirst, DAY.atTime(11, 0));
        clock.set(DAY.atTime(12, 15));
        bookings.detail(restrictedStudent, restrictedSecond);

        JsonNode data = roster(adminToken);
        assertEquals(100, data.path("policy").path("full_score").asInt());
        assertEquals(10, data.path("policy").path("deduction_per_violation").asInt());
        assertEquals(2, data.path("policy").path("threshold").asInt());
        assertEquals(360, data.path("policy").path("duration_hours").asInt());
        assertEquals(90, data.path("policy").path("warning_score").asInt());
        assertEquals(80, data.path("policy").path("restricted_score").asInt());
        assertEquals("Asia/Shanghai", data.path("campus_zone").asText());
        assertEquals(DAY.atTime(12, 15), localTime(data.path("server_now")));

        JsonNode restricted = data.path("restricted");
        assertEquals(1, restricted.size());
        assertEquals(restrictedStudent, restricted.get(0).path("user").path("id").asLong());
        assertEquals("202500002", restricted.get(0).path("user").path("campus_id").asText());
        assertEquals(80, restricted.get(0).path("score").asInt());
        assertEquals(2, restricted.get(0).path("violation_count").asInt());
        assertEquals("automatic", restricted.get(0).path("restriction").path("source").asText());
        assertEquals(DAY.atTime(12, 15), localTime(restricted.get(0).path("restriction").path("starts_at")));
        assertEquals(DAY.atTime(12, 15).plusDays(15), localTime(restricted.get(0).path("restriction").path("ends_at")));
        assertEquals("no_show", restricted.get(0).path("latest_violation").path("type").asText());

        JsonNode warning = data.path("warning");
        assertEquals(1, warning.size());
        assertEquals(warningStudent, warning.get(0).path("user").path("id").asLong());
        assertEquals("202500001", warning.get(0).path("user").path("campus_id").asText());
        assertEquals(90, warning.get(0).path("score").asInt());
        assertEquals(1, warning.get(0).path("violation_count").asInt());
        assertTrue(warning.get(0).path("restriction").isMissingNode());
        assertEquals(DAY.atTime(10, 0).plusDays(15), localTime(warning.get(0).path("reset_at")));
        assertEquals("abandon", warning.get(0).path("latest_violation").path("type").asText());

        for (JsonNode entry : restricted) assertNotEquals(normalStudent, entry.path("user").path("id").asLong());
        for (JsonNode entry : warning) assertNotEquals(normalStudent, entry.path("user").path("id").asLong());
        for (JsonNode entry : warning) assertNotEquals(admin, entry.path("user").path("id").asLong());
    }

    @Test
    void manualRestrictionsAreNotInTheRosterAndExpiredRoundsSettleOut() throws Exception {
        long warningReservation = book(warningStudent, "10:00", "10:30");
        long restrictedFirst = book(restrictedStudent, "11:00", "11:30");
        long restrictedSecond = book(restrictedStudent, "12:00", "12:30");
        abandon(warningStudent, warningReservation, DAY.atTime(10, 0));
        abandon(restrictedStudent, restrictedFirst, DAY.atTime(11, 0));
        clock.set(DAY.atTime(12, 15));
        bookings.detail(restrictedStudent, restrictedSecond);

        String end = DAY.plusDays(3).atTime(9, 0).atZone(BookingPolicy.CAMPUS_ZONE).toOffsetDateTime().toString();
        restrictions.create(admin, new Requests.RestrictionCreate(normalStudent, end, "手动限制测试", "测试核实依据", true, operation()));
        JsonNode before = roster(adminToken);
        assertEquals(1, before.path("restricted").size());
        assertEquals(restrictedStudent, before.path("restricted").get(0).path("user").path("id").asLong());
        assertEquals(1, before.path("warning").size());
        assertEquals(warningStudent, before.path("warning").get(0).path("user").path("id").asLong());

        clock.set(DAY.plusDays(16).atTime(0, 0));
        JsonNode after = roster(adminToken);
        assertEquals(0, after.path("restricted").size());
        assertEquals(0, after.path("warning").size());
    }

    @Test
    void rosterRequiresAnActiveAdministrator() throws Exception {
        http.perform(get("/api/admin/credit-roster")).andExpect(status().isUnauthorized());
        http.perform(get("/api/admin/credit-roster").header("Authorization", "Bearer " + warningToken))
            .andExpect(status().isForbidden());
        http.perform(get("/api/admin/credit-roster").header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk());
    }

    private JsonNode roster(String token) throws Exception {
        var response = http.perform(get("/api/admin/credit-roster").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andReturn().getResponse();
        return json.readTree(response.getContentAsString()).path("data");
    }

    private long account(String username, String role, String hash) {
        return db.insert("INSERT INTO users(username,password_hash,role,campus_id) VALUES(?,?,?,?)",
            username, hash, role, username);
    }

    private String login(String username) throws Exception {
        var response = http.perform(post("/api/auth/login")
            .with(request -> { request.setRemoteAddr(UUID.randomUUID().toString()); return request; })
            .contentType("application/json")
            .content(json.writeValueAsString(Map.of("username", username, "password", PASSWORD))))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(response).path("data").path("token").asText();
    }

    private long book(long user, String start, String end) {
        return Store.id(bookings.create(user, new Requests.Reservation(seat, DAY.toString(), start, end)), "id");
    }

    private void abandon(long user, long reservation, LocalDateTime at) {
        clock.set(at);
        var result = bookings.action(user, reservation, "abandon");
        assertEquals(200, result.status(), result.message());
    }

    private LocalDateTime localTime(JsonNode value) {
        return OffsetDateTime.parse(value.asText()).toLocalDateTime();
    }

    private String operation() {
        return UUID.randomUUID().toString();
    }
}
