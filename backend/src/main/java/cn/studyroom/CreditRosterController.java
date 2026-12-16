package cn.studyroom;

import javax.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 管理端信誉名单只读查询；权限同时由 WebSecurity 的 /api/admin/** 规则强制。 */
@RestController
@RequestMapping("/api")
public class CreditRosterController {
    private final CreditRosterService roster;

    public CreditRosterController(CreditRosterService roster) {
        this.roster = roster;
    }

    @GetMapping("/admin/credit-roster")
    Object list(HttpServletRequest req) {
        return Api.ok(roster.list(WebSecurity.uid(req)));
    }
}
