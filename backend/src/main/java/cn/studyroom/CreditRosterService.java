package cn.studyroom;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** BR-15 信誉名单只读投影：当前自动限制学生与 90 分预警学生，不改变扣分或限制规则。 */
@Service
public class CreditRosterService {
    static final int FULL_SCORE = 100;
    static final int DEDUCTION = 10;
    static final int THRESHOLD = 2;
    static final int DURATION_HOURS = 360;
    static final int WARNING_SCORE = 90;
    private final Store db;
    private final AuthService auth;
    private final BookingService bookings;
    private final CreditRoundService credit;
    private final Clock clock;

    public CreditRosterService(Store db, AuthService auth, BookingService bookings, CreditRoundService credit, Clock clock) {
        this.db = db;
        this.auth = auth;
        this.bookings = bookings;
        this.credit = credit;
        this.clock = clock;
    }

    @Transactional
    public Map<String, Object> list(long actor) {
        db.lockBookings();
        requireAdmin(actor);
        LocalDateTime now = now();
        // 与现有管理限制列表一致：先收敛到期的轮次与限制，再读取同一快照。
        bookings.settleRestrictions(now);

        var restrictedRows = db.list("""
            SELECT r.id AS restriction_id, r.user_id, r.starts_at, r.ends_at, r.reason, r.version,
                   u.username, u.real_name, u.campus_id, u.role, u.status
            FROM restrictions r JOIN users u ON u.id = r.user_id
            WHERE r.source = 'automatic' AND r.released_at IS NULL
              AND r.ends_at > ? AND (r.starts_at <= ? OR r.effects_applied_at IS NOT NULL)
              AND u.role IN ('student', 'staff')
            ORDER BY r.ends_at ASC, r.id ASC
            """, Timestamp.valueOf(now), Timestamp.valueOf(now));
        Map<Long, Map<String, Object>> restricted = new LinkedHashMap<>();
        for (var row : restrictedRows) {
            long userId = Store.id(row, "user_id");
            if (!restricted.containsKey(userId)) restricted.put(userId, entry(row, now, true));
        }

        var warningRows = db.list("""
            SELECT cr.user_id, u.username, u.real_name, u.campus_id, u.role, u.status
            FROM credit_rounds cr JOIN users u ON u.id = cr.user_id
            WHERE cr.closed_at IS NULL AND cr.reset_at > ?
              AND u.role IN ('student', 'staff')
              AND (SELECT count(*)
                   FROM credit_round_violations cv JOIN violations v ON v.id = cv.violation_id
                   WHERE cv.round_id = cr.id AND cv.user_id = cr.user_id AND v.status = 'active') = 1
            ORDER BY cr.reset_at ASC, cr.user_id ASC
            """, Timestamp.valueOf(now));
        List<Map<String, Object>> warning = new ArrayList<>();
        for (var row : warningRows) {
            long userId = Store.id(row, "user_id");
            if (restricted.containsKey(userId)) continue;
            var view = credit.overview(userId, now);
            if (!(view.get("score") instanceof Number score) || score.intValue() != WARNING_SCORE) continue;
            warning.add(entry(row, now, false));
        }

        var result = new LinkedHashMap<String, Object>();
        result.put("server_now", AttachmentService.offset(now));
        result.put("campus_zone", BookingPolicy.CAMPUS_ZONE.getId());
        result.put("policy", Map.of(
            "full_score", FULL_SCORE,
            "deduction_per_violation", DEDUCTION,
            "threshold", THRESHOLD,
            "duration_hours", DURATION_HOURS,
            "warning_score", WARNING_SCORE,
            "restricted_score", FULL_SCORE - THRESHOLD * DEDUCTION));
        result.put("restricted", new ArrayList<>(restricted.values()));
        result.put("warning", warning);
        return result;
    }

    private Map<String, Object> entry(Map<String, Object> row, LocalDateTime now, boolean restricted) {
        long userId = Store.id(row, "user_id");
        var creditView = credit.overview(userId, now);
        var user = new LinkedHashMap<String, Object>();
        user.put("id", userId);
        for (String key : List.of("username", "real_name", "campus_id", "role", "status")) user.put(key, row.get(key));
        var entry = new LinkedHashMap<String, Object>();
        entry.put("user", user);
        entry.put("score", creditView.get("score"));
        entry.put("violation_count", creditView.get("violation_count"));
        entry.put("deduction_per_violation", creditView.get("deduction_per_violation"));
        entry.put("reset_at", creditView.get("reset_at"));
        entry.put("latest_violation", latestViolation(userId));
        if (restricted) {
            var restriction = new LinkedHashMap<String, Object>();
            restriction.put("id", row.get("restriction_id"));
            restriction.put("source", "automatic");
            restriction.put("starts_at", AttachmentService.offset(row.get("starts_at")));
            restriction.put("ends_at", AttachmentService.offset(row.get("ends_at")));
            restriction.put("reason", row.get("reason"));
            restriction.put("version", row.get("version"));
            entry.put("restriction", restriction);
        }
        return entry;
    }

    private Map<String, Object> latestViolation(long userId) {
        var rows = db.list("""
            SELECT v.id, v.type, v.occurred_at, v.registered_at, cv.effective_at
            FROM credit_rounds cr
            JOIN credit_round_violations cv ON cv.round_id = cr.id AND cv.user_id = cr.user_id
            JOIN violations v ON v.id = cv.violation_id AND v.user_id = cr.user_id
            WHERE cr.user_id = ? AND cr.closed_at IS NULL AND v.status = 'active'
            ORDER BY cv.effective_at DESC, v.id DESC LIMIT 1
            """, userId);
        if (rows.isEmpty()) return null;
        var row = rows.get(0);
        var result = new LinkedHashMap<String, Object>();
        result.put("id", row.get("id"));
        result.put("type", row.get("type"));
        result.put("occurred_at", AttachmentService.offset(row.get("occurred_at")));
        result.put("registered_at", AttachmentService.offset(row.get("registered_at")));
        result.put("effective_at", AttachmentService.offset(row.get("effective_at")));
        return result;
    }

    private void requireAdmin(long actor) {
        var user = auth.profile(actor);
        Api.require("admin".equals(user.get("role")) && "active".equals(user.get("status")), 403, "需要启用的管理员权限");
    }

    private LocalDateTime now() {
        return LocalDateTime.ofInstant(clock.instant(), BookingPolicy.CAMPUS_ZONE).truncatedTo(ChronoUnit.MICROS);
    }
}
