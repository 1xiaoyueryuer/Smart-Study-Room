import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFile} from 'node:fs/promises'
import * as vue from 'vue'
import * as records from '../src/composables/recordPage.js'
import * as campusDateTime from '../src/composables/campusDateTime.js'
import {violationLabels} from '../src/composables/recordLabels.js'
import * as complaintForm from '../src/composables/complaintForm.js'
import * as complaintVisibility from '../src/composables/complaintVisibility.js'
import * as complaintFormLogic from '../src/composables/useComplaintForm.js'
import { useEvidenceUploadQueue } from '../src/composables/useEvidenceUploadQueue.js'
import * as restrictionManagementLogic from '../src/composables/useRestrictionManagement.js'
import * as adminRecordsLogic from '../src/composables/useAdminRecords.js'
import * as restrictionsPanelLogic from '../src/composables/useRestrictionsPanel.js'
import * as violationsPanelLogic from '../src/composables/useViolationsPanel.js'
import {validEligibility,eligibilityText,restrictionStatuses,restrictionPayload,offsetInstant} from '../src/composables/restrictionForm.js'
const rows=(start,count)=>Array.from({length:count},(_,n)=>({id:start+n,status:'active',type:'no_show',source:'automatic',reason:'工程记录'+(start+n)}))
const envelope=(items,query,total=45)=>({items,total,page:query.page,page_size:query.page_size,server_now:'2026-10-30T20:00+08:00'})
async function component(file,mocks,exports,extra={}){const source=(await readFile(new URL(file,import.meta.url),'utf8')).split('<script setup>')[1].split('</script>')[0],cleanup=[],context=vm.createContext({defineProps:()=>({autoLoad:false}),defineExpose(){},crypto,...extra}),module=new vm.SourceTextModule(source+`\nexport {${exports}}`,{context});await module.link(specifier=>{const values=mocks[specifier]||(specifier==='vue'?{...vue,onMounted(){},watch(){},onBeforeUnmount:fn=>cleanup.push(fn)}:specifier.endsWith('/recordPage.js')?records:specifier.endsWith('/campusDateTime.js')?campusDateTime:specifier.endsWith('/recordLabels.js')?{violationLabels}:specifier.endsWith('.vue')?{default:{}}:specifier.endsWith('/useComplaintForm.js')?complaintFormLogic:specifier.endsWith('/useRestrictionManagement.js')?restrictionManagementLogic:specifier.endsWith('/useAdminRecords.js')?adminRecordsLogic:specifier.endsWith('/useRestrictionsPanel.js')?restrictionsPanelLogic:specifier.endsWith('/useViolationsPanel.js')?violationsPanelLogic:null);assert.ok(values,specifier);return new vm.SyntheticModule(Object.keys(values),function(){for(const[k,v]of Object.entries(values))this.setExport(k,v)},{context})});await module.evaluate();return {...module.namespace,cleanup}}
test('record filters keep exact domain fields and admin user scope; normalized requests always include real server page',()=>{
 for(const domain of ['reservation','violation','restriction','complaint','appeal']){const own=records.recordFields(domain),admin=records.recordFields(domain,true);assert.equal(own.some(f=>f.key==='user_id'),false);assert.equal(admin.some(f=>f.key==='user_id'),true);assert.ok(own.some(f=>f.key==='date_from'));assert.ok(own.some(f=>f.key==='date_to'))}
 assert.deepEqual(records.recordQuery({date_from:'2026-10-01',date_to:'2026-10-30',room_id:'2',seat_no:' A-01 ',status:'completed',record_type:'usage'},2),{page:2,page_size:10,date_from:'2026-10-01',date_to:'2026-10-30',room_id:2,seat_no:'A-01',status:'completed',record_type:'usage'})
 for(const source of [{room_id:0},{user_id:'1.5'},{date_from:'2026-10-31',date_to:'2026-10-01'}])assert.throws(()=>records.recordQuery(source))
})
test('server filtering and pagination preserve authoritative totals, apply resets page1, turn and refresh retain applied query',async()=>{
 const calls=[],p=records.createRecordPager(async query=>{calls.push({...query});return{data:envelope(rows(query.page===1?1:11,10),query)}})
 p.filters.value={status:'active',date_from:'2026-10-01'};await p.apply();assert.equal(p.snapshot.value.total,45);assert.equal(p.items.value.length,10);await p.turn(2);assert.equal(p.items.value[0].id,11);assert.equal(p.snapshot.value.total,45);p.filters.value.status='revoked';await p.refresh();assert.equal(calls.at(-1).status,'active');assert.equal(calls.at(-1).page,2);await p.apply();assert.equal(calls.at(-1).page,1);assert.equal(calls.at(-1).status,'revoked')
})
test('failed new query leaves last successful rows, total, timestamp and query; next page uses successful applied scope',async()=>{
 let fail=false;const calls=[],p=records.createRecordPager(async query=>{calls.push({...query});if(fail)throw new Error('HTTP503');return{data:envelope(rows(1,10),query)}});p.filters.value={status:'active'};await p.apply();const old=p.snapshot.value,query=p.snapshotQuery.value;fail=true;p.filters.value={status:'revoked'};await p.apply();assert.equal(p.snapshot.value,old);assert.equal(p.snapshotQuery.value,query);assert.equal(p.applied.value.status,'active');assert.match(p.error.value,/503/);fail=false;await p.turn(2);assert.equal(calls.at(-1).status,'active')
})
test('newer query wins, legacy array response never becomes verified data, disposed response does not update',async()=>{
 const pending=[],p=records.createRecordPager(query=>new Promise(resolve=>pending.push({query,resolve})));const first=p.refresh(),second=p.turn(2);pending[1].resolve({data:envelope(rows(11,10),pending[1].query)});await second;pending[0].resolve({data:envelope(rows(1,10),pending[0].query)});await first;assert.equal(p.snapshot.value.page,2);const q=records.createRecordPager(async()=>({data:[]}));await q.refresh();assert.equal(q.loaded.value,false);assert.match(q.error.value,/不完整/);const third=p.turn(3);p.dispose();pending[2].resolve({data:envelope(rows(41,5),pending[2].query)});await third;assert.equal(p.snapshot.value.page,2)
})
test('empty beyond-last server page preserves full total and no client slice or fabricated category counts',async()=>{
 const p=records.createRecordPager(async query=>({data:envelope([],query,45)}));await p.turn(4);assert.equal(p.items.value.length,0);assert.equal(p.snapshot.value.total,45);assert.equal(p.snapshot.value.page,4);const source=(await Promise.all(['../src/views/MyReservationsView.vue','../src/components/ReservationRecordsTable.vue'].map(file=>readFile(new URL(file,import.meta.url),'utf8')))).join(' ');assert.doesNotMatch(source,/usePagination\(|statusBuckets\.(pending|checked_in|unused_ended)/);assert.match(source,/RecordPageControls/);const controls=await readFile(new URL('../src/components/RecordPageControls.vue',import.meta.url),'utf8');assert.match(controls,/snapshot\.total/)
})
test('notification violation target outside page is fetched independently and stays available even list query fails',async()=>{
 let fail=false;const ids=[],single={...rows(99,1)[0],notified_at:'2026-10-30T10:00+08:00'};const p=await component('../src/components/ViolationsPanel.vue',{'vue-router':{useRoute:()=>({query:{violation_id:'99'}})},'../api/violation':{listMyViolations:async query=>{if(fail)throw new Error('page unavailable');return{data:envelope(rows(1,20),query)}},getMyViolation:async id=>{ids.push(id);return{data:single}}}},'items,linkedRecord,linkedError,error,refresh');await p.refresh();assert.equal(p.items.value.some(r=>r.id===99),false);assert.equal(p.linkedRecord.value.id,99);fail=true;await p.refresh();assert.equal(p.linkedRecord.value.id,99);assert.match(p.error.value,/unavailable/);assert.deepEqual(ids,[99,99]);const source=await readFile(new URL('../src/components/ViolationsPanel.vue',import.meta.url),'utf8');assert.doesNotMatch(source,/通知关联记录未在.*列表中找到/)
})
test('notification restriction target outside first page uses safe single endpoint independently of current eligibility error',async()=>{
 const p=await component('../src/components/RestrictionsPanel.vue',{'vue-router':{useRoute:()=>({query:{restriction_id:'99'}})},'../api/restriction':{listMyRestrictions:async query=>({data:envelope(rows(1,20),query)}),getMyRestriction:async id=>({data:{id,status:'released',reason:'本人安全单条'}}),getBookingEligibility:async()=>{throw new Error('eligibility unavailable')}},'../composables/restrictionForm.js':{validEligibility,eligibilityText}},'items,linkedRecord,eligibility,eligibilityError,refresh');await p.refresh();assert.equal(p.items.value.some(r=>r.id===99),false);assert.equal(p.linkedRecord.value.id,99);assert.equal(p.eligibility.value,null);assert.match(p.eligibilityError.value,/unavailable/)
 const source=await readFile(new URL('../src/components/RestrictionsPanel.vue',import.meta.url),'utf8');assert.match(source,/这条消息对应的预约限制/);assert.match(source,/BookingRestrictionNotice[^>]+:records="eligibility.active_restrictions"/);assert.doesNotMatch(source,/通知关联限制|独立读取|独立有效限制/)
})
test('admin restriction private evidence is read from single detail, never assumed present on paginated list',async()=>{
 const listRow={id:90,status:'active',version:1,subject:{id:2,role:'student'},source:'manual',reason:'公开原因'},requests=[]
 const p=await component('../src/components/admin/RestrictionManagement.vue',{'../../api/admin':{listUsers:async()=>({data:[]})},'../../api/restriction':{listAdminRestrictions:async query=>({data:envelope([listRow],query,1)}),getAdminRestriction:async id=>{requests.push(id);return{data:{...listRow,verification_note:'ADMIN_PRIVATE',release_verification_note:null}}},createRestriction:async()=>{},releaseRestriction:async()=>{}},'../../composables/restrictionForm.js':{restrictionStatuses,restrictionPayload,validEligibility,eligibilityText,offsetInstant},'../ui/feedback':{confirmDialog:async()=>{}}},'items,selectedDetails,selected,choose,loadList');await p.loadList();assert.equal('verification_note'in p.items.value[0],false);await p.choose(p.items.value[0]);assert.deepEqual(requests,[90]);assert.equal(p.selectedDetails.value.verification_note,'ADMIN_PRIVATE');assert.equal(p.selected.value.unverified,undefined)
})


test('Enter applies filters from an input while buttons keep their own keyboard actions',async()=>{
 const source=await readFile(new URL('../src/components/RecordFilters.vue',import.meta.url),'utf8')
 assert.doesNotMatch(source,/<form|type="submit"/);assert.match(source,/type="button"/)
 const events=[]
 const page=await component('../src/components/RecordFilters.vue',{},'applyOnEnter',{
   defineProps:()=>({config:{fields:[]},modelValue:{}}),
   defineEmits:()=>event=>events.push(event)
 })
 const submit=tagName=>({target:{tagName},preventDefault(){},stopPropagation(){}})
 page.applyOnEnter(submit('BUTTON'))
 page.applyOnEnter({...submit('INPUT'),isComposing:true})
 assert.deepEqual(events,[])
 page.applyOnEnter(submit('INPUT'))
 assert.deepEqual(events,['apply'])
})

test('administrator reservation filters use named options and a completed reservation cannot open correction',async()=>{
  const requests=[],events=[]
  let canCorrect=false
  const panel=await component('../src/components/admin/AdminRecords.vue',{
    vue:{...vue,onMounted(){},onBeforeUnmount(){}},
    '../../api/admin':{
      listUsers:async()=>({data:[{id:4201,real_name:'筛选测试账号',username:'209900001'}]}),
      listRoomSeats:async roomId=>({data:{seats:[{seat_no:roomId===1301?'测试座位':'新房间座位'}]}})
    },
    '../../api/room':{getRooms:async()=>({data:[{id:1301,name:'测试自习室'},{id:1302,name:'新自习室'}]})},
    '../../api/reservation':{
      listAdminReservations:async query=>{requests.push({...query});return{data:envelope([],query,0)}},
      getAdminReservation:async id=>({data:{reservation:{id},can_correct:canCorrect}})
    },
    '../../api/violation':{listAdminViolations:async()=>{}},
    '../../composables/complaintForm.js':complaintForm,
    '../../composables/appealForm.js':{violationLabels:{}}
  },'loadFilterOptions,fields,filters,pager,open,startCorrection',{
    defineProps:()=>({kind:'reservation'}),
    defineEmits:()=> (...args)=>events.push(args)
  })
  await panel.loadFilterOptions()
  const field=key=>panel.fields.value.find(item=>item.key===key)
  assert.equal(field('room_id').options[1].label,'测试自习室')
  assert.equal(field('user_id').options[1].label,'筛选测试账号 · 209900001')
  assert.equal(field('seat_no').disabled,true)
  panel.filters.value={...panel.filters.value,room_id:1301,user_id:4201}
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(field('seat_no').options[1].value,'测试座位')
  panel.filters.value={...panel.filters.value,seat_no:'测试座位'}
  await panel.pager.apply()
  assert.deepEqual(requests[0],{page:1,page_size:10,record_type:'reservation',room_id:1301,user_id:4201,seat_no:'测试座位'})
  panel.filters.value={...panel.filters.value,room_id:1302}
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(panel.filters.value.seat_no,'')
  assert.equal(field('seat_no').options[1].value,'新房间座位')
  await panel.open(5301)
  panel.startCorrection()
  assert.deepEqual(events,[])
  canCorrect=true
  await panel.open(5302)
  panel.startCorrection()
  assert.deepEqual(events,[['correct',5302]])
})

test('complaint reservation picker requests the first five reservations and keeps entry context read-only', async () => {
  const complaint = (await Promise.all(['../src/components/ComplaintForm.vue','../src/components/ComplaintLocationFields.vue','../src/composables/useComplaintForm.js'].map(file=>readFile(new URL(file,import.meta.url),'utf8')))).join(' ')
  assert.match(complaint, /recentChoicesQuery = \{ page: 1, page_size: 5 \}/)
  assert.match(complaint, /listMyReservations\(recentChoicesQuery\)/)
  assert.match(complaint, /getReservation\(id\)/)
  assert.match(complaint, /!reservation\.reservationFromEntry && reservation\.choosingReservation/)
  assert.doesNotMatch(complaint, /RecordFilters|RecordPageControls/)

  const listCalls = [], detailCalls = []
  const mocks = {
    '../api/complaint': { createComplaint() {}, getComplaint() {}, getComplaintAttachment() {}, getComplaintRoomSeats() {}, uploadComplaintAttachment() {} },
    '../api/room': { getRooms() {} },
    '../api/reservation': {
      listMyReservations: async query => { listCalls.push({ ...query }); return { data: envelope(rows(2, 5), query) } },
      getReservation: async id => {
        detailCalls.push(id)
        if (id === 999) throw { status: 403 }
        return { data: { id, room_name: '1F-A区', seat_no: '01-02', res_date: '2026-11-27', start_time: '08:00:00', end_time: '08:30:00' } }
      }
    },
    '../composables/complaintForm.js': complaintForm,
    '../composables/complaintVisibility.js': complaintVisibility,
    '../composables/checkinDeadline.js': { checkinDeadlineOf() {} },
    '../composables/useEvidenceUploadQueue.js': { useEvidenceUploadQueue }
  }
  const setup = (props) => component('../src/components/ComplaintForm.vue', mocks,
    'applyInitial,changeType,choices,choosingReservation,context,contextError,reservationSlot,selectReservation',
    { defineProps: () => props, defineEmits: () => () => {} })
  const linked = await setup({ initialReservationId: '342', initialType: 'occupation' })
  linked.applyInitial()
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(listCalls, [])
  assert.deepEqual(detailCalls, [342])
  assert.equal(linked.choosingReservation.value, false)
  assert.equal(linked.reservationSlot(linked.context.value), '2026-11-27 08:00–08:30')
  linked.changeType('service')
  assert.equal(linked.context.value.id, 342)
  const center = await setup({ initialType: 'service' })
  center.changeType('occupation')
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(listCalls, [{ page: 1, page_size: 5 }])
  assert.equal(center.choices.value.length, 5)
  await center.selectReservation(999)
  assert.equal(center.contextError.value, '只能为本人预约发起求助。')
  await center.selectReservation(4)
  assert.equal(center.context.value.id, 4)
  await center.selectReservation(null)
  assert.equal(center.context.value, null)
  for (const cleanup of [...linked.cleanup, ...center.cleanup]) cleanup()
})

test('complaint submission keeps its description and retries with the two available photos after one expires', async t => {
  const requests = [], photoReads = [], detailReads = [], emitted = []
  const attachmentIds = [
    '00000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000002',
    '00000000-0000-4000-8000-000000000003'
  ]
  let savedComplaint
  const page = await component('../src/components/ComplaintForm.vue', {
    '../api/complaint': {
      async createComplaint(body) {
        requests.push(structuredClone(body))
        if (requests.length === 1) throw { status: 409 }
        const attachments = body.attachment_ids.map(id => ({ id }))
        savedComplaint = {
          id: 71, status: 'submitted', operation_id: body.operation_id,
          attachments, attachment_count: attachments.length, events: []
        }
        return { data: savedComplaint }
      },
      async getComplaint(id) {
        detailReads.push(id)
        return { data: savedComplaint }
      },
      async getComplaintAttachment(id) {
        photoReads.push(id)
        if (id === attachmentIds[1]) throw { status: 404 }
        return new Blob()
      },
      getComplaintRoomSeats() {},
      uploadComplaintAttachment() {}
    },
    '../api/room': { getRooms() {} },
    '../api/reservation': { getReservation() {}, listMyReservations() {} },
    '../composables/complaintForm.js': complaintForm,
    '../composables/complaintVisibility.js': complaintVisibility,
    '../composables/checkinDeadline.js': { checkinDeadlineOf() {} },
    '../composables/useEvidenceUploadQueue.js': { useEvidenceUploadQueue }
  }, 'applyInitial,changeRoom,changeType,confirmSubmission,description,error,expiredCount,items,previewOpen,publicDetails,publicSummary,receipt,record,repair,selectedVisibility,selectedPublicPhotoIds,submit,togglePublicPhoto,unsafeArea,visibility', {
    defineProps: () => ({ initialType: 'service' }),
    defineEmits: () => (...event) => emitted.push(event)
  })
  t.after(() => page.cleanup.forEach(dispose => dispose()))

  page.applyInitial()
  assert.equal(page.visibility.value, 'campus')
  page.changeType('occupation')
  assert.equal(page.visibility.value, 'private')
  page.changeType('service')
  assert.equal(page.visibility.value, 'campus')
  page.changeRoom(12)
  page.repair.value = { faultType: '照明/电气', impactScope: 'one_seat', safetyRisk: 'none' }
  page.unsafeArea.value = 'no'
  page.description.value = '座位旁的灯无法开启，请协助维修。'
  page.items.value = attachmentIds.map(id => ({ key: id, phase: 'uploaded', metadata: { id } }))

  await page.submit()
  assert.match(page.error.value, /公开摘要/)
  assert.deepEqual(requests, [])
  page.publicSummary.value = '  有座位照明故障  '
  page.publicDetails.value = '  靠窗座位的台灯检修前无法使用。  '
  page.togglePublicPhoto(attachmentIds[1], true)
  await page.submit()
  assert.equal(page.previewOpen.value, true)
  assert.deepEqual(requests, [])
  await page.confirmSubmission()
  assert.deepEqual(requests[0].attachment_ids, attachmentIds)
  assert.equal(requests[0].service_kind, 'facility_repair')
  assert.equal(requests[0].room_id, 12)
  assert.equal(requests[0].visibility, 'campus')
  assert.equal(requests[0].public_summary, '有座位照明故障')
  assert.equal(requests[0].public_details, '靠窗座位的台灯检修前无法使用。')
  assert.deepEqual(requests[0].public_attachment_ids, [attachmentIds[1]])
  assert.deepEqual(photoReads, attachmentIds)
  assert.deepEqual(Array.from(page.items.value, item => item.phase), ['uploaded', 'expired', 'uploaded'])
  assert.equal(page.expiredCount.value, 1)
  assert.deepEqual(Array.from(page.selectedPublicPhotoIds.value), [])
  assert.match(page.error.value, /有照片已失效/)
  assert.equal(page.description.value, '座位旁的灯无法开启，请协助维修。')
  assert.equal(page.receipt.value, null)
  assert.deepEqual(detailReads, [])
  assert.deepEqual(emitted, [])

  page.selectedVisibility.value = 'private'
  await page.submit()
  assert.equal(requests.length, 2)
  assert.deepEqual(requests[1].attachment_ids, [attachmentIds[0], attachmentIds[2]])
  assert.equal(requests[1].room_id, requests[0].room_id)
  assert.equal(requests[1].description, requests[0].description)
  assert.equal(requests[1].visibility, 'private')
  assert.equal(requests[1].public_summary, null)
  assert.equal(requests[1].public_details, null)
  assert.deepEqual(requests[1].public_attachment_ids, [])
  assert.notEqual(requests[1].operation_id, requests[0].operation_id)
  assert.equal(page.receipt.value.id, 71)
  assert.equal(page.record.value.id, 71)
  assert.deepEqual(detailReads, [71])
  assert.deepEqual(emitted, [['created', 71]])
})
