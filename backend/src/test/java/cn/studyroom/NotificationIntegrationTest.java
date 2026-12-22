package cn.studyroom;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.Timestamp;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.*;
import org.springframework.boot.test.context.*;
import org.springframework.context.annotation.*;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.web.servlet.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** S27 engineering fixtures exercise real HTTP, typed events and owner boundaries. */
@EnabledIfEnvironmentVariable(named="STUDYROOM_INTEGRATION",matches="true")
@SpringBootTest(properties={"spring.datasource.url=${STUDYROOM_TEST_DB_URL:jdbc:postgresql://127.0.0.1:5433/studyroom_java_test}","studyroom.seed=false","studyroom.scheduler-enabled=false"})
@AutoConfigureMockMvc(print=MockMvcPrint.NONE)
class NotificationIntegrationTest {
    @TestConfiguration static class TimeConfig {@Bean @Primary MinuteBookingIntegrationTest.TestClock testClock(){var c=new MinuteBookingIntegrationTest.TestClock();c.set(LocalDate.now(BookingPolicy.CAMPUS_ZONE).minusDays(1).atTime(9,0));return c;}}
    @Autowired NotificationService notifications;@Autowired org.springframework.transaction.support.TransactionTemplate transactions;
    @Autowired Store db;@Autowired MockMvc http;@Autowired ObjectMapper json;@Autowired StringRedisTemplate redis;
    @Autowired BookingService bookings;@Autowired OpeningScheduleService opening;@Autowired SeatCodeService codes;
    @Autowired ComplaintService complaints;@Autowired ComplaintManagementService management;@Autowired ComplaintWorkflowService workflow;
    @Autowired AppealService appeals;
    @Autowired RestrictionWorkflow restrictions;
    @Autowired MinuteBookingIntegrationTest.TestClock clock;
    long owner,other,admin,room,seat;LocalDate base;String remote,ownerToken,otherToken;
    @BeforeEach void fixture()throws Exception{
        assertEquals("studyroom_java_test",db.one("SELECT current_database() AS name").get("name"));TestDatabaseCleanup.clear(db);base=LocalDate.now(BookingPolicy.CAMPUS_ZONE).minusDays(1);clock.set(base.atTime(9,0));remote="s27-msg-"+UUID.randomUUID();String hash=new BCryptPasswordEncoder().encode("S02-test-only-password");
        owner=db.insert("INSERT INTO users(username,password_hash,role,campus_id) VALUES('s27_owner',?,'student','S27-owner')",hash);other=db.insert("INSERT INTO users(username,password_hash,role,campus_id) VALUES('s27_other',?,'staff','S27-other')",hash);admin=db.insert("INSERT INTO users(username,password_hash,role,campus_id) VALUES('s27_admin',?,'admin','S27-admin')",hash);
        room=db.insert("INSERT INTO rooms(name,seat_rows,seat_cols) VALUES('S27 engineering room',1,1)");opening.initializeDefaults(room);seat=db.insert("INSERT INTO seats(room_id,seat_no,row_no,col_no) VALUES(?,'01',1,1)",room);ownerToken=login("owner");otherToken=login("other");
    }
    @AfterEach void clearRate(){redis.delete("studyroom-java:rate:login:"+remote);}
    String key(){return UUID.randomUUID().toString();}
    String login(String name)throws Exception{var result=http.perform(post("/api/auth/login").with(r->{r.setRemoteAddr(remote);return r;}).contentType("application/json").content(json.writeValueAsString(Map.of("username","s27_"+name,"password","S02-test-only-password")))).andExpect(status().isOk()).andReturn();return json.readTree(result.getResponse().getContentAsString()).path("data").path("token").asText();}
    JsonNode getData(String path,String token)throws Exception{return json.readTree(http.perform(get(path).header("Authorization","Bearer "+token)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("data");}
    JsonNode postData(String path,String token)throws Exception{return json.readTree(http.perform(post(path).header("Authorization","Bearer "+token)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("data");}
    void page(JsonNode data,int total,int number,int size,int count){assertEquals(total,data.path("total").asInt());assertEquals(number,data.path("page").asInt());assertEquals(size,data.path("page_size").asInt());assertEquals(count,data.path("items").size());OffsetDateTime.parse(data.path("server_now").asText());}
    long legacy(long user,String type,boolean read){return db.insert("INSERT INTO notifications(user_id,type,title,content,is_read,created_at) VALUES(?,?,'S27 explicit engineering legacy','Old message mentions reservation #999999; do not infer target',?,?)",user,type,read,Timestamp.valueOf(base.atTime(8,59,59,123456000)));}
    List<Long> ids(JsonNode data){var result=new ArrayList<Long>();data.path("items").forEach(x->result.add(x.path("id").asLong()));return result;}
    @Test void moreThanTwoHundredMessagesHaveTrueTotalsStablePagesAndOwnerWideCounts()throws Exception{
        for(int i=0;i<230;i++)legacy(owner,"system",i<30);for(int i=0;i<4;i++)legacy(other,"system",false);
        var first=getData("/api/notifications?page=1&page_size=50",ownerToken);page(first,230,1,50,50);assertEquals(230,first.path("counts").path("total").asInt());assertEquals(200,first.path("counts").path("unread").asInt());assertEquals(230,first.path("counts").path("by_type").path("system").asInt());
        var all=new ArrayList<Long>();for(int p=1;p<=5;p++){var data=getData("/api/notifications?page="+p+"&page_size=50",ownerToken);page(data,230,p,50,p==5?30:50);all.addAll(ids(data));}assertEquals(230,new HashSet<>(all).size());for(int i=1;i<all.size();i++)assertTrue(all.get(i-1)>all.get(i),"same created_at uses id DESC");
        page(getData("/api/notifications?page=6&page_size=50",ownerToken),230,6,50,0);var filtered=getData("/api/notifications?type=system&is_read=true&page_size=50",ownerToken);page(filtered,30,1,50,30);assertEquals(230,filtered.path("counts").path("total").asInt());assertEquals(200,filtered.path("counts").path("unread").asInt());
    }
    @Test void readsReportActualChangedRowsAndNeverChangeAnotherOwner()throws Exception{
        long one=legacy(owner,"system",false),two=legacy(owner,"system",false),foreign=legacy(other,"system",false);
        var read=postData("/api/notifications/"+one+"/read",ownerToken);assertEquals(one,read.path("id").asLong());assertEquals(1,read.path("marked").asInt());assertEquals(1,read.path("unread_count").asInt());assertEquals(0,postData("/api/notifications/"+one+"/read",ownerToken).path("marked").asInt());
        http.perform(post("/api/notifications/"+foreign+"/read").header("Authorization","Bearer "+ownerToken)).andExpect(status().isForbidden());http.perform(post("/api/notifications/999999999/read").header("Authorization","Bearer "+ownerToken)).andExpect(status().isNotFound());
        var all=postData("/api/notifications/read_all",ownerToken);assertEquals(1,all.path("marked").asInt());assertEquals(0,all.path("unread_count").asInt());assertEquals(0,postData("/api/notifications/read_all",ownerToken).path("marked").asInt());assertEquals(1,getData("/api/notifications/unread_count",otherToken).path("count").asInt());
        assertEquals(1,db.count("SELECT count(*) FROM notifications WHERE id=? AND is_read",two));legacy(owner,"system",false);assertEquals(1,getData("/api/notifications/unread_count",ownerToken).path("count").asInt());
    }
    @Test void clockRollbackDefersFutureNotificationsUntilTheirOriginalCreationTime() throws Exception {
        long visible = legacy(owner,"system",false);
        LocalDateTime created = base.atTime(10,0,0,123456000);
        clock.set(created);
        String endsAt = created.plusDays(15).atZone(BookingPolicy.CAMPUS_ZONE).toOffsetDateTime().toString();
        restrictions.create(admin, new Requests.RestrictionCreate(owner, endsAt, "工程模拟预约限制", "工程模拟核实依据", true, key()));
        var stored = db.one("""
            SELECT id, to_jsonb(n)::text AS raw FROM notifications n
            WHERE user_id=? AND type='restriction_started'
            """, owner);
        long future = Store.id(stored,"id");

        clock.set(created.minusNanos(1000));
        var before = getData("/api/notifications",ownerToken);
        page(before,1,1,20,1);
        assertEquals(List.of(visible),ids(before));
        assertEquals(1,before.path("counts").path("total").asInt());
        assertEquals(1,before.path("counts").path("unread").asInt());
        assertEquals(1,before.path("counts").path("by_type").path("system").asInt());
        assertFalse(before.path("counts").path("by_type").has("restriction_started"));
        page(getData("/api/notifications?type=restriction_started&is_read=false",ownerToken),0,1,20,0);
        assertEquals(1,getData("/api/notifications/unread_count",ownerToken).path("count").asInt());

        String readFuture = "/api/notifications/" + future + "/read";
        http.perform(post(readFuture).header("Authorization","Bearer "+ownerToken)).andExpect(status().isNotFound());
        http.perform(post(readFuture).header("Authorization","Bearer "+otherToken)).andExpect(status().isForbidden());
        var marked = postData("/api/notifications/read_all",ownerToken);
        assertEquals(1,marked.path("marked").asInt());
        assertEquals(0,marked.path("unread_count").asInt());
        assertEquals(stored.get("raw"),db.one("SELECT to_jsonb(n)::text AS raw FROM notifications n WHERE id=?",future).get("raw"));

        clock.set(created);
        var after = getData("/api/notifications",ownerToken);
        page(after,2,1,20,2);
        assertEquals(List.of(future,visible),ids(after));
        assertEquals(2,after.path("counts").path("total").asInt());
        assertEquals(1,after.path("counts").path("by_type").path("restriction_started").asInt());
        assertEquals(1,getData("/api/notifications/unread_count",ownerToken).path("count").asInt());
        var restored = after.path("items").get(0);
        assertFalse(restored.path("is_read").asBoolean());
        assertEquals("restriction",restored.path("business_type").asText());
        assertEquals(after.path("server_now").asText(),restored.path("created_at").asText());
        assertEquals(stored.get("raw"),db.one("SELECT to_jsonb(n)::text AS raw FROM notifications n WHERE id=?",future).get("raw"));
        var markedAfter = postData(readFuture,ownerToken);
        assertEquals(1,markedAfter.path("marked").asInt());
        assertEquals(0,markedAfter.path("unread_count").asInt());
    }
    @Test void oldMessagesWithoutTypedLinksStayUnknownWithoutGuessOrResend()throws Exception{
        long id=legacy(owner,"reservation_success",true);var before=db.one("SELECT to_jsonb(n)::text AS row FROM notifications n WHERE id=?",id).get("row");var response=getData("/api/notifications",ownerToken);page(response,1,1,20,1);var item=response.path("items").get(0);assertEquals(id,item.path("id").asLong());assertTrue(item.path("business_id").isNull()||item.path("business_id").isMissingNode());assertTrue(item.path("business_type").isNull()||item.path("business_type").isMissingNode());assertTrue(item.path("is_read").asBoolean());assertTrue(item.path("content").asText().contains("#999999"));
        assertEquals(before,db.one("SELECT to_jsonb(n)::text AS row FROM notifications n WHERE id=?",id).get("row"));assertEquals(1,db.count("SELECT count(*) FROM notifications WHERE user_id=?",owner));
    }
    @Test void categoryFiltersApplyBeforePaginationAndKeepOwnerWideCounts() throws Exception {
        long first = legacy(owner,"complaint_initial_arrangement",false);
        long second = legacy(owner,"complaint_service_progress",true);
        long third = legacy(owner,"complaint_feedback",false);
        legacy(other,"complaint_feedback",false);
        for (int i=0;i<10;i++) legacy(owner,"system",false);

        var unfiltered = getData("/api/notifications?page_size=10",ownerToken);
        page(unfiltered,13,1,10,10);
        assertTrue(!ids(unfiltered).contains(first) && !ids(unfiltered).contains(second) && !ids(unfiltered).contains(third));
        String category = "/api/notifications?types=complaint_initial_arrangement,complaint_service_progress,complaint_feedback";
        var pageOne = getData(category+"&page_size=2",ownerToken);
        var pageTwo = getData(category+"&page_size=2&page=2",ownerToken);
        page(pageOne,3,1,2,2);
        page(pageTwo,3,2,2,1);
        assertEquals(List.of(third,second),ids(pageOne));
        assertEquals(List.of(first),ids(pageTwo));
        var unread = getData(category+"&is_read=false",ownerToken);
        page(unread,2,1,20,2);
        assertEquals(List.of(third,first),ids(unread));
        assertEquals(unfiltered.path("counts"),unread.path("counts"));
    }
    @Test void filtersRejectScopeExpansionAndSnapshotHasExplicitCampusOffset()throws Exception{
        legacy(owner,"system",false);var response=getData("/api/notifications",ownerToken);assertEquals(base.atTime(9,0).atZone(BookingPolicy.CAMPUS_ZONE).toInstant(),OffsetDateTime.parse(response.path("server_now").asText()).toInstant());
        for(String query:List.of("page=0","page_size=51","is_read=1","is_read=unknown","type=not_a_type","types=","types=system,unknown","type=system&types=system","user_id="+other,"unexpected=value"))http.perform(get("/api/notifications?"+query).header("Authorization","Bearer "+ownerToken)).andExpect(status().isBadRequest());http.perform(get("/api/notifications")).andExpect(status().isUnauthorized());
    }
    @Test void authoritativeBookingEventsHaveTypedReservationAndUniqueEventKeys()throws Exception{
        long reservation=Store.id(bookings.create(owner,new Requests.Reservation(seat,base.toString(),"10:00","11:00")),"id");codes.generate(admin,seat,new Requests.SeatCodeChange(0L,"S27 engineering code"));String code=Store.text(db.one("SELECT code_value FROM seat_codes WHERE seat_id=?",seat),"code_value");clock.set(base.atTime(10,0));bookings.checkin(owner,reservation,code);clock.set(base.atTime(10,5));bookings.action(owner,reservation,"checkout");bookings.tick();bookings.tick();
        var rows=db.list("SELECT * FROM notifications WHERE reservation_id=? ORDER BY id",reservation);assertEquals(3,rows.size());assertEquals(Set.of("reservation_success","reservation_checkin","reservation_completed"),new HashSet<>(rows.stream().map(x->x.get("type")).toList()));assertEquals(3,new HashSet<>(rows.stream().map(x->x.get("event_key")).toList()).size());assertTrue(rows.stream().allMatch(x->x.get("event_key")!=null&&Store.id(x,"user_id")==owner));
        var response=getData("/api/notifications",ownerToken);response.path("items").forEach(x->{assertEquals(reservation,x.path("business_id").asLong());assertTrue(x.path("business_type").isTextual());});
        Object eventKey=rows.get(0).get("event_key");assertThrows(RuntimeException.class,()->db.update("INSERT INTO notifications(user_id,type,title,content,reservation_id,event_key) VALUES(?,'reservation_success','duplicate','duplicate',?,?)",owner,reservation,eventKey));assertThrows(RuntimeException.class,()->db.update("INSERT INTO notifications(user_id,type,title,content,reservation_id,event_key) VALUES(?,'reservation_success','wrong owner','wrong owner',?,?)",other,reservation,"s27-cross-owner"));assertEquals(3,db.count("SELECT count(*) FROM notifications WHERE reservation_id=?",reservation));
    }
    long version(long complaint){return Store.id(db.one("SELECT version FROM complaints WHERE id=?",complaint),"version");}
    @Test void operatorWorkAlertsAreTypedDeduplicatedAndLimitedToCurrentAdministrators() throws Exception {
        long secondAdmin=db.insert("""
            INSERT INTO users(username,password_hash,role,campus_id)
            SELECT 's27_second_admin',password_hash,'admin','S27-admin-2' FROM users WHERE id=?
            """,admin);
        long disabledAdmin=db.insert("""
            INSERT INTO users(username,password_hash,role,campus_id,status)
            SELECT 's27_disabled_admin',password_hash,'admin','S27-admin-disabled','disabled' FROM users WHERE id=?
            """,admin);
        var urgent=new Requests.Complaint("service",null,room,"PRIVATE urgent evidence",List.of(),key(),
            "facility_repair",null,"线路问题","minor",true,false);
        long urgentId=Store.id(complaints.create(owner,urgent),"id");
        assertEquals(urgentId,Store.id(complaints.create(owner,urgent),"id"));

        var report=new Requests.Complaint("service",null,room,"工程模拟普通工单",List.of(),key(),
            "other_service","环境卫生",null,null,null,null);
        long returnedId=Store.id(complaints.create(owner,report),"id");
        management.accept(admin,returnedId,new Requests.ComplaintAccept(version(returnedId),key(),"核对现场",null,null,null,null));
        workflow.feedback(admin,returnedId,new Requests.ComplaintFeedback(version(returnedId),key(),"已核查","现场记录"));
        var objection=new Requests.ComplaintResponse(version(returnedId),key(),"PRIVATE objection","unresolved",null);
        assertEquals(200,workflow.action(owner,returnedId,"respond",objection).status());
        assertEquals(200,workflow.action(owner,returnedId,"respond",objection).status());

        bookings.create(owner,new Requests.Reservation(seat,base.toString(),"10:00","11:00"));
        clock.set(base.atTime(10,15));
        bookings.tick();
        long violation=Store.id(db.one("SELECT id FROM violations WHERE user_id=?",owner),"id");
        var appeal=new Requests.Appeal(key(),"PRIVATE appeal evidence",List.of());
        var first=appeals.create(owner,violation,appeal);
        assertEquals(Boolean.TRUE,appeals.create(owner,violation,appeal).get("replayed"));
        long appealId=((Number)((Map<?,?>)first.get("appeal")).get("id")).longValue();

        String adminToken=login("admin");
        var page=getData("/api/notifications",adminToken);
        assertEquals(3,page.path("counts").path("unread").asInt());
        for(var entry:Map.of("admin_complaint_urgent",urgentId,"admin_complaint_returned",returnedId,
            "admin_appeal_submitted",appealId).entrySet()) {
            var notice=getData("/api/notifications?type="+entry.getKey(),adminToken).path("items").get(0);
            assertEquals(entry.getValue().longValue(),notice.path("business_id").asLong());
            assertFalse(notice.toString().contains("PRIVATE"));
        }
        assertEquals(0,getData("/api/notifications?type=admin_complaint_urgent",ownerToken).path("total").asInt());
        assertEquals(3,db.count("SELECT count(*) FROM notifications WHERE user_id=?",secondAdmin));
        assertEquals(0,db.count("SELECT count(*) FROM notifications WHERE user_id=?",disabledAdmin));
        long secondNotice=Store.id(db.one("SELECT id FROM notifications WHERE user_id=? AND type='admin_complaint_urgent'",secondAdmin),"id");
        db.update("UPDATE users SET role='staff' WHERE id=?",secondAdmin);
        String staffToken=login("second_admin");
        assertEquals(0,getData("/api/notifications",staffToken).path("total").asInt());
        assertEquals(0,getData("/api/notifications/unread_count",staffToken).path("count").asInt());
        assertEquals(0,postData("/api/notifications/read_all",staffToken).path("marked").asInt());
        http.perform(post("/api/notifications/"+secondNotice+"/read").header("Authorization","Bearer "+staffToken))
            .andExpect(status().isNotFound());
    }
    @Test void complaintFeedbackRoundsAndAutomaticClosureUseTheirActualEventIdentities()throws Exception{
        long id=Store.id(complaints.create(owner,new Requests.Complaint("service",null,room,"S27 engineering complaint",List.of(),key(),"other_service","环境卫生",null,null,null,null)),"id");management.accept(admin,id,new Requests.ComplaintAccept(version(id),key(),"工程模拟初步安排：先核对环境卫生问题，再说明后续处理。",null,null,null,null));var first=new Requests.ComplaintFeedback(version(id),key(),"First result","First verified public basis");workflow.feedback(admin,id,first);workflow.feedback(admin,id,first);
        assertEquals(200,workflow.action(owner,id,"respond",new Requests.ComplaintResponse(version(id),key(),"Engineering objection","unresolved",null)).status());workflow.feedback(admin,id,new Requests.ComplaintFeedback(version(id),key(),"Second result","Second public basis"));clock.set(base.plusDays(7).atTime(9,0));workflow.settleExpired();workflow.settleExpired();
         var rows=db.list("SELECT n.type,n.content,n.complaint_event_id,n.event_key,e.event_type,e.complaint_id FROM notifications n JOIN complaint_events e ON e.id=n.complaint_event_id WHERE n.complaint_id=? ORDER BY n.id",id);assertEquals(4,rows.size());assertEquals(2,rows.stream().filter(x->Store.text(x,"type").equals("complaint_feedback")).count());assertEquals(1,rows.stream().filter(x->Store.text(x,"type").equals("complaint_auto_closed")).count());assertEquals(1,rows.stream().filter(x->Store.text(x,"type").equals("complaint_initial_arrangement")).count());assertEquals(4,new HashSet<>(rows.stream().map(x->x.get("complaint_event_id")).toList()).size());assertEquals(4,new HashSet<>(rows.stream().map(x->x.get("event_key")).toList()).size());rows.forEach(x->assertEquals(id,Store.id(x,"complaint_id")));
         assertEquals(2,rows.stream().filter(x->Store.text(x,"content").contains("截止时间："+base.plusDays(7)+" 09:00:00")).count());
        // Proposed new typed-FK safety: another complaint/event or receiver must not fit.
        long otherComplaint=Store.id(complaints.create(owner,new Requests.Complaint("service",null,room,"Different engineering complaint",List.of(),key(),"other_service","环境卫生",null,null,null,null)),"id");Object event=rows.get(0).get("complaint_event_id");
        assertThrows(RuntimeException.class,()->db.update("INSERT INTO notifications(user_id,type,title,content,complaint_id,complaint_event_id,event_key) VALUES(?,'complaint_feedback','wrong event','wrong event',?,?,?)",owner,otherComplaint,event,"s27-wrong-complaint-event"));
        assertThrows(RuntimeException.class,()->db.update("INSERT INTO notifications(user_id,type,title,content,complaint_id,complaint_event_id,event_key) VALUES(?,'complaint_feedback','wrong receiver','wrong receiver',?,?,?)",other,id,event,"s27-wrong-complaint-owner"));
    }
    @Test void notificationFailureRollsBackReservationInsteadOfSilentlyDroppingTheMessage(){
        db.update("ALTER TABLE notifications ADD CONSTRAINT s27_fail_publish CHECK(type<>'reservation_success') NOT VALID");try{assertThrows(RuntimeException.class,()->bookings.create(owner,new Requests.Reservation(seat,base.toString(),"10:00","11:00")));assertEquals(0,db.count("SELECT count(*) FROM reservations"));assertEquals(0,db.count("SELECT count(*) FROM audit_events WHERE action='reservation.create'"));assertEquals(0,db.count("SELECT count(*) FROM notifications"));}finally{db.update("ALTER TABLE notifications DROP CONSTRAINT s27_fail_publish");}
    }
    @Test void publisherRequiresBusinessTransactionAndIdenticalEventReplayPreservesOriginalReadTime(){
        long reservation=Store.id(bookings.create(owner,new Requests.Reservation(seat,base.toString(),"10:00","11:00")),"id");clock.set(base.atTime(10,15));bookings.tick();var notice=db.one("SELECT * FROM notifications WHERE user_id=? AND type='violation'",owner);long violation=Store.id(notice,"violation_id"),id=Store.id(notice,"id");String title=Store.text(notice,"title"),content=Store.text(notice,"content");
        assertThrows(org.springframework.transaction.IllegalTransactionStateException.class,()->notifications.violation(owner,violation,title,content,base.atTime(10,16)));
        notifications.read(owner,id);var before=db.one("SELECT to_jsonb(n)::text AS row FROM notifications n WHERE id=?",id).get("row");long count=db.count("SELECT count(*) FROM notifications");Long repeated=transactions.execute(t->notifications.violation(owner,violation,title,content,base.atTime(10,16)));assertEquals(id,repeated);assertEquals(before,db.one("SELECT to_jsonb(n)::text AS row FROM notifications n WHERE id=?",id).get("row"));assertEquals(count,db.count("SELECT count(*) FROM notifications"));
        var failure=assertThrows(Api.Failure.class,()->transactions.execute(t->notifications.violation(owner,violation,title,"different event text",base.atTime(10,16))));assertEquals(409,failure.status);assertEquals(before,db.one("SELECT to_jsonb(n)::text AS row FROM notifications n WHERE id=?",id).get("row"));assertEquals("unused_ended",db.one("SELECT status FROM reservations WHERE id=?",reservation).get("status"));
    }
}
