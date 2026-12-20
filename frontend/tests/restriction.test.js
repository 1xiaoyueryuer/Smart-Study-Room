import {recordTestImport} from './record-fixtures.js'
import * as reviewManagement from '../src/composables/reviewManagement.js'
import * as restrictionManagementLogic from '../src/composables/useRestrictionManagement.js'
import * as notificationsCenterLogic from '../src/composables/useNotificationsCenter.js'
import * as restrictionsPanelLogic from '../src/composables/useRestrictionsPanel.js'
import * as restrictionRecordLogic from '../src/composables/restrictionRecord.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFile} from 'node:fs/promises'
import * as vue from 'vue'
import {formatCampusDateTime} from '../src/composables/campusDateTime.js'
import * as ssr from 'vue/server-renderer'
import {compileTemplate,parse} from '@vue/compiler-sfc'
import {restrictionStatuses,restrictionPayload,validEligibility,eligibilityText,offsetInstant} from '../src/composables/restrictionForm.js'
import {violationLabels} from '../src/composables/recordLabels.js'
const subject={id:10,username:'staff',real_name:'模拟教职工',role:'staff',status:'disabled',campus_id:'S10'}
const record=(extra={})=>({id:90,source:'manual',status:'active',version:1,starts_at:'2026-11-01T09:00+08:00',ends_at:'2026-11-02T10:00+08:00',created_at:'2026-11-01T09:00+08:00',reason:'工程模拟公开限制。',creator_display_name:'模拟管理员',subject,verification_source:'admin_self_report',legacy_remaining_only:false,verification_note:'工程模拟私有依据',notification_id:900,notified_at:'2026-11-01T09:00+08:00',...extra})
const eligibility=(active=[record()])=>({can_book:!active.length,blocked_by:active.length?'restrictions':null,active_restrictions:active,server_now:'2026-11-01T09:00+08:00',campus_zone:'Asia/Shanghai'})
const form=()=>({user_id:10,ends_at:'2026-11-02T10:00',reason:' 工程模拟公开限制。 ',verification_note:'工程模拟私有依据',facts_confirmed:true})
const effects=()=>({cancelled_pending:[{reservation_id:7,status:'cancelled',ended_at:'2026-11-01T09:00+08:00',termination_reason:'admin_restriction',termination_note:'工程模拟公开限制。'}],settled_unused_count:1,continued_checked_in_count:1})
async function script(file,mocks,exports,extra={}){const source=(await readFile(new URL(file,import.meta.url),'utf8')).split('<script setup>')[1].split('</script>')[0],context=vm.createContext({defineExpose(){},...extra}),module=new vm.SourceTextModule(source+`\nexport {${exports}}`,{context});await module.link(specifier=>{const values=recordTestImport(specifier,mocks[specifier])||(specifier.endsWith('/reviewManagement.js')?reviewManagement:null)||(specifier.endsWith('/useRestrictionManagement.js')?restrictionManagementLogic:null)||(specifier.endsWith('/useNotificationsCenter.js')?notificationsCenterLogic:null)||(specifier.endsWith('/useRestrictionsPanel.js')?restrictionsPanelLogic:null)||(specifier.endsWith('.vue')?{default:{}}:null);assert.ok(values,specifier);return new vm.SyntheticModule(Object.keys(values),function(){for(const[key,value]of Object.entries(values))this.setExport(key,value)},{context})});await module.evaluate();return{page:module.namespace,context}}
async function admin(overrides={}){
  const calls=[],cleanup=[],dialogs=[];let rows=[record()],uuid=0
  const api={getAdminRestriction:async id=>({data:record({id})}),listAdminRestrictions:async query=>{calls.push(['list',query]);return{data:structuredClone(rows)}},createRestriction:async body=>{calls.push(['create',body]);return{data:{operation_id:body.operation_id,restriction:record(),effects:effects(),eligibility:eligibility()}}},releaseRestriction:async(id,body)=>{calls.push(['release',id,body]);const released=record({status:'released',version:2,released_at:'2026-11-01T09:01+08:00',release_reason:body.reason,release_notification_id:901,release_notified_at:'2026-11-01T09:01+08:00'});rows=[released,record({id:91})];return{data:{operation_id:body.operation_id,restriction:released,effects:effects(),eligibility:eligibility([record({id:91})])}}},...overrides}
  const value=await script('../src/components/admin/RestrictionManagement.vue',{vue:{ref:vue.ref,computed:vue.computed,onMounted(){},onBeforeUnmount:fn=>cleanup.push(fn)},'../../api/admin':{listUsers:async()=>({data:[subject,{id:1,role:'admin',username:'admin'}]})},'../../api/restriction':api,'../../composables/restrictionForm.js':{restrictionStatuses,restrictionPayload,validEligibility,eligibilityText,offsetInstant},'../ui/feedback':{confirmDialog:overrides.confirmDialog|| (async text=>dialogs.push(text))}},'users,items,loaded,loading,error,filters,form,releaseForm,selected,submitting,unknown,readPending,pending,actionError,receipt,busy,userOptions,loadUsers,loadList,choose,act,retryUnknown,refresh',{crypto:{randomUUID:()=>`op-${++uuid}`}})
  await value.page.loadUsers();return{...value.page,calls,dialogs,cleanup,setRows:value=>{rows=value}}
}
test('manual payload separates public/private facts, uses explicit campus offset and never supplies starts or credit data',()=>{
  const body=restrictionPayload(form());assert.equal(body.ends_at,'2026-11-02T10:00+08:00');assert.deepEqual(Object.keys(body).sort(),['ends_at','facts_confirmed','reason','user_id','verification_note']);assert.equal(body.reason,'工程模拟公开限制。')
  for(const patch of [{facts_confirmed:false},{verification_note:''},{reason:'字'.repeat(1001)},{user_id:null},{ends_at:'2026-11-02T10:00:00.1234567'}])assert.throws(()=>restrictionPayload({...form(),...patch}))
  assert.equal(offsetInstant('2026-11-02T10:00+08:00'),offsetInstant('2026-11-02T10:00:00.000000+08:00'))
})
test('administrator explicitly selects a disabled ordinary account and confirms a frozen minimal body without invented impact counts',async()=>{
  let release;const page=await admin({confirmDialog:text=>{page.dialogs.push(text);return new Promise(done=>{release=done})}});assert.equal(page.form.value.user_id,null);assert.equal(page.userOptions.value.some(row=>row.value===1),false);assert.equal(page.userOptions.value.find(row=>row.value===10).label,'S10');page.form.value=form();const request=page.act('create');page.form.value.reason='后改不得污染';release();await request
  const body=page.calls.find(call=>call[0]==='create')[1];assert.equal(body.reason,'工程模拟公开限制。');assert.equal(body.ends_at,'2026-11-02T10:00+08:00');assert.equal('starts_at'in body,false)
  const summary=page.dialogs[0].children
  const visibleText=summary.filter(node=>node.type==='p').map(node=>node.children).join('\n')
  assert.match(visibleText,/模拟教职工/)
  assert.match(visibleText,/使用中的预约继续/)
  assert.match(visibleText,/2026-11-02 10:00:00/)
  assert.doesNotMatch(visibleText,/预计取消\d|。。|工程模拟私有依据/)
  assert.match(summary.find(node=>node.type==='details').children.map(node=>node.children).join('\n'),/工程模拟私有依据/)
  assert.equal(page.receipt.value.effects.continued_checked_in_count,1)
})
test('releasing one record uses its real version and preserves other active restrictions and nonzero actual effects',async()=>{
  const page=await admin();await page.loadList();await page.choose(page.items.value[0]);page.releaseForm.value=form();await page.act('release');const request=page.calls.find(call=>call[0]==='release');assert.equal(request[1],90);assert.equal(request[2].version,1);assert.equal('user_id'in request[2],false);assert.equal(page.receipt.value.eligibility.can_book,false);assert.equal(page.receipt.value.eligibility.active_restrictions[0].id,91);assert.equal(page.receipt.value.effects.settled_unused_count,1);assert.match(eligibilityText(page.receipt.value.eligibility),/仍有有效/)
})
test('expired release 409 refreshes real state without a release receipt or losing the original inputs',async()=>{
  let page;page=await admin({releaseRestriction:async()=>{page.setRows([record({status:'expired'})]);throw{status:409,message:'已到期，不可人工解除'}}});await page.loadList();await page.choose(page.items.value[0]);page.releaseForm.value=form();await page.act('release');assert.equal(page.selected.value.status,'expired');assert.equal(page.receipt.value,null);assert.equal(page.releaseForm.value.reason,' 工程模拟公开限制。 ');assert.match(page.actionError.value,/已到期，不可人工解除。请核对更新后的记录/)
})
test('unknown restriction result freezes endpoint and body, and explicit retry alone reuses its UUID',async()=>{
  const attempts=[];let page
  page=await admin({createRestriction:async body=>{attempts.push(structuredClone(body));if(attempts.length===1)throw{status:null};return{data:{operation_id:body.operation_id,replayed:true,restriction:record(),effects:effects(),eligibility:eligibility()}}}});page.form.value=form();await page.act('create');assert.equal(page.unknown.value,true);page.form.value.reason='修改';await page.act('create');await page.retryUnknown();assert.equal(attempts.length,2);assert.deepEqual(attempts[0],attempts[1]);assert.equal(page.unknown.value,false)
})
test('successful restriction write followed by failed GET retains the receipt and retries only reads',async()=>{
  let posts=0,broken=false;const page=await admin({listAdminRestrictions:async()=>{if(broken)throw new Error('工程模拟列表失败');return{data:[]}},createRestriction:async body=>{posts++;broken=true;return{data:{operation_id:body.operation_id,restriction:record(),effects:effects(),eligibility:eligibility()}}}});page.form.value=form();await page.act('create');assert.equal(page.readPending.value,true);assert.match(page.error.value,/操作已保存/);assert.equal(page.receipt.value.restriction.id,90);await page.act('create');await page.refresh();assert.equal(posts,1)
})
test('cancelled confirmation makes no write, malformed effects stay unknown, and old list responses cannot replace newer snapshots',async()=>{
  const cancel=await admin({confirmDialog:async()=>{throw new Error('取消')}});cancel.form.value=form();await cancel.act('create');assert.equal(cancel.calls.some(call=>call[0]==='create'),false)
  const invalid=await admin({createRestriction:async body=>({data:{operation_id:body.operation_id,restriction:record(),effects:{...effects(),cancelled_pending:[{reservation_id:7,status:'cancelled',termination_reason:'user_cancelled'}]},eligibility:eligibility()}})});invalid.form.value=form();await invalid.act('create');assert.equal(invalid.unknown.value,true);assert.equal(invalid.receipt.value,null)
  const requests=[];const late=await admin({listAdminRestrictions:()=>new Promise(resolve=>requests.push(resolve))});const first=late.loadList(),second=late.loadList();requests[1]({data:[record({id:92})]});await second;requests[0]({data:[record({id:91})]});await first;assert.equal(late.items.value[0].id,92)
  let finish;const leaving=await admin({createRestriction:body=>new Promise(resolve=>{finish=()=>resolve({data:{operation_id:body.operation_id,restriction:record(),effects:effects(),eligibility:eligibility()}})})});leaving.form.value=form();const writing=leaving.act('create');await new Promise(resolve=>setImmediate(resolve));leaving.cleanup.forEach(fn=>fn());finish();await writing;assert.equal(leaving.receipt.value,null)
})
async function owner(history,eligibilityApi,query={restriction_id:'90'}){const cleanup=[];const result=await script('../src/components/RestrictionsPanel.vue',{vue:{...vue,onMounted(){},onBeforeUnmount:fn=>cleanup.push(fn),watch(){}},'vue-router':{useRoute:()=>({query})},'../api/restriction':{listMyRestrictions:history,getBookingEligibility:eligibilityApi,getMyRestriction:async id=>{if(id!==90)throw new Error('目标无权读取');return{data:record()}}},'../composables/restrictionForm.js':{validEligibility,eligibilityText}},'items,loaded,loading,error,eligibility,eligibilityError,linkedId,linkedRecord,refresh');return{...result.page,cleanup}}
test('owner eligibility failure never means eligible, and notification lookup uses only successfully loaded own records',async()=>{
  const page=await owner(async()=>({data:[record()]}),async()=>{throw new Error('资格读取失败')});assert.equal(page.linkedRecord.value,null);await page.refresh();assert.equal(page.linkedRecord.value.id,90);assert.equal(page.eligibility.value,null);assert.match(page.eligibilityError.value,/资格读取失败/)
  const disabled=await owner(async()=>({data:[record()]}),async()=>({data:{...eligibility(),blocked_by:'disabled'}}),{restriction_id:'99'});await disabled.refresh();assert.equal(disabled.linkedRecord.value,null);assert.match(eligibilityText(disabled.eligibility.value),/账号已停用/);assert.equal(disabled.eligibility.value.active_restrictions.length,1)
})
test('an older in-flight qualification cannot replace the post-expiry eligibility refresh', async () => {
  const pending = []
  const page = await owner(async () => ({ data: [] }), () => new Promise(resolve => pending.push(resolve)), {})
  const older = page.refresh()
  const latest = page.refresh()
  pending[1]({ data: { ...eligibility([]), can_book: true, blocked_by: null } })
  await latest
  pending[0]({ data: eligibility([record()]) })
  await older
  assert.equal(page.eligibility.value.can_book, true)
  assert.equal(page.eligibility.value.active_restrictions.length, 0)
})
test('actual legacy record template identifies remaining-transfer start and unknown original facts without leaking private evidence',async()=>{
  const recordValue = record({source:'legacy', legacy_remaining_only:true, creator_display_name:null, reason:'旧限制剩余效力，原原因未留存', verification_note:'DO_NOT_RENDER_PRIVATE'})
  const html = await renderRestriction(recordValue)
  assert.match(html, /历史记录开始时间/)
  assert.match(html, /原生效时间未记录/)
  assert.match(html, /原限制原因未记录/)
  assert.doesNotMatch(html, /DO_NOT_RENDER_PRIVATE|旧处罚从2026/)
})
test('restriction APIs preserve owner-only reads and frozen create/release paths without a fabricated preview endpoint',async()=>{
  const calls=[],context=vm.createContext({}),module=new vm.SourceTextModule(await readFile(new URL('../src/api/restriction.js',import.meta.url),'utf8'),{context});await module.link(()=>new vm.SyntheticModule(['default'],function(){this.setExport('default',{get:(...args)=>calls.push(['get',...args]),post:(...args)=>calls.push(['post',...args])})},{context}));await module.evaluate();module.namespace.listMyRestrictions();module.namespace.getBookingEligibility();const body={operation_id:'same-key',reason:'工程模拟'};module.namespace.createRestriction(body);module.namespace.releaseRestriction(90,body);assert.deepEqual(calls.map(call=>call[1]),['/restrictions/mine','/booking-eligibility','/admin/restrictions','/admin/restrictions/90/release']);assert.equal(calls[2][2],body);assert.equal(calls[3][2],body);assert.equal(calls[0][2].params,undefined)
})

test('restriction notification links require typed real IDs and never infer an identifier or eligibility from free text',async()=>{
  const {page}=await script('../src/views/NotificationsView.vue',{vue:{ref:vue.ref,computed:vue.computed,onMounted(){}},'../composables/usePagination':{usePagination:items=>({page:vue.ref(1),pages:vue.computed(()=>1),pageItems:items})},'../components/ui/feedback':{message:{success(){}}},'../api/notification':{listNotifications:async()=>({data:[]}),markRead:async()=>{},markAllRead:async()=>({data:{marked:0}})},'../stores/notification':{useNotificationStore:()=>({refresh(){},decrement(){},clear(){}})}},'restrictionTarget,typeMeta')
  for(const type of ['restriction_started','restriction_released','restriction_cancelled']){const target=page.restrictionTarget({type,restriction_id:90});assert.equal(target.path,'/profile');assert.equal(target.query.restriction_id,90);assert.equal(target.hash,'#restrictions');assert.ok(page.typeMeta[type].text)}
  assert.equal(page.restrictionTarget({type:'restriction_released',content:'限制#90已解除'}),null);assert.equal(page.restrictionTarget({type:'restriction_started',restriction_id:'90'}),null);assert.equal(page.restrictionTarget({type:'system',restriction_id:90}),null)
})

const sources=()=>[
  {id:303,type:'occupation_refusal',source:'manual',status:'active',reservation_id:null,occurred_at:'2026-10-01T08:01:00.000001+08:00',registered_at:'2026-10-03T08:01+08:00',reason:'工程模拟来源甲',source_event_id:999,complaint_id:888,reporter:'PRIVATE_REPORTER',private_note:'PRIVATE_FACT',identity_basis:'PRIVATE_IDENTITY'},
  {id:101,type:'no_show',source:'automatic',status:'active',reservation_id:44,occurred_at:'2026-10-02T08:02+08:00',registered_at:'2026-10-03T08:02+08:00',reason:'工程模拟来源乙'},
  {id:202,type:'abandon',source:'automatic',status:'revoked',reservation_id:45,occurred_at:'2026-10-02T08:03+08:00',registered_at:'2026-10-03T08:03+08:00',reason:'工程模拟来源丙'},
]
const automatic=(extra={})=>record({id:92,source:'automatic',creator_display_name:null,verification_source:'system_rolling_violations',automatic_evaluation:{evaluated_at:'2026-10-31T08:01+08:00',window_start:'2026-10-01T08:01+08:00',window_end:'2026-10-31T08:01+08:00',window_start_inclusive:true,window_end_inclusive:true,threshold:3,duration_hours:168,source_violations:sources()},...extra})
async function renderRestriction(recordValue, collapseDetails = false, summaryOnly = false){
  const source=await readFile(new URL('../src/components/RestrictionRecord.vue',import.meta.url),'utf8'),{descriptor}=parse(source),context=vm.createContext({defineProps:()=>({record:recordValue,summaryOnly})}),scriptModule=new vm.SourceTextModule(descriptor.scriptSetup.content+'\nexport {restrictionStatuses,violationLabels,restrictionSources,durationText,completeEvaluation,formatCampusDateTime}',{context})
  await scriptModule.link(specifier=>{const values=specifier.endsWith('/campusDateTime.js')?{formatCampusDateTime}:specifier.endsWith('/recordLabels.js')?{violationLabels}:specifier.endsWith('/restrictionRecord.js')?restrictionRecordLogic:{restrictionStatuses};return new vm.SyntheticModule(Object.keys(values),function(){for(const[key,value]of Object.entries(values))this.setExport(key,value)},{context})});await scriptModule.evaluate()
  const compiled=compileTemplate({source:descriptor.template.content,filename:'RestrictionRecord.vue',id:'s20record',ssr:true,ssrCssVars:[]}),module=new vm.SourceTextModule(compiled.code,{context});await module.link(specifier=>{const values=specifier==='vue'?vue:ssr;return new vm.SyntheticModule(Object.keys(values),function(){for(const[key,value]of Object.entries(values))this.setExport(key,value)},{context})});await module.evaluate();return ssr.renderToString(vue.createSSRApp({props:['record','collapseDetails','summaryOnly'],setup:()=>scriptModule.namespace,ssrRender:module.namespace.ssrRender},{record:recordValue,collapseDetails,summaryOnly}))
}
test('collapsible restrictions show the reason and both dates before the closed details', async () => {
  const html = await renderRestriction(automatic(), true)
  assert.match(html, /限制原因.*生效时间.*截止时间.*<details class="record-details"><summary>限制详情<\/summary>.*触发限制的违规记录.*<\/details>/s)
  assert.doesNotMatch(html, /<details[^>]*\bopen\b/)
  assert.doesNotMatch(await renderRestriction(automatic()), /<details|<summary/)
})
test('actual automatic restriction template preserves all three server-ordered sources, original times and current revoked status without private fields',async()=>{
  const html = await renderRestriction(automatic())
  assert.match(html, /因累计违规暂停预约/)
  assert.match(html, /触发限制的违规记录/)
  assert.match(html, /决定时间<\/th><td[^>]*>2026-10-31 08:01:00/)
  assert.match(html, /统计时间<\/th><td[^>]*>2026-10-01 08:01:00 至 2026-10-31 08:01:00/)
  assert.match(html, /累计 3 次有效违规，暂停预约 7 天/)
  assert.deepEqual([...html.matchAll(/违规 #(\d+)/g)].map(match => Number(match[1])), [303, 101, 202])
  for (const entry of sources()) {
    const occurred = entry.occurred_at.slice(0, 16).replace('T', ' ')
    const registered = entry.registered_at.slice(0, 16).replace('T', ' ')
    assert.ok(html.includes(occurred))
    assert.ok(html.includes(registered))
    assert.ok(html.includes(entry.reason))
  }
  assert.match(html, /违规 #202[^<]*已撤销/)
  assert.match(html, /关联预约 #44/)
  assert.doesNotMatch(html, /PRIVATE_|complaints\/888|source_event_id|#null|暂时无法显示|起止时刻均计入/)
})
test('credit round restriction displays its two trigger sources and fifteen-day duration', async () => {
  const value = automatic()
  value.automatic_evaluation = {
    ...value.automatic_evaluation,
    policy_version: 'credit_round_v1',
    threshold: 2,
    duration_hours: 360,
    source_violations: sources().slice(0, 2)
  }
  const html = await renderRestriction(value)
  assert.match(html, /统计时间/)
  assert.match(html, /累计 2 次有效违规，暂停预约 15 天/)
  assert.equal((html.match(/违规 #/g) || []).length, 2)
  assert.doesNotMatch(html, /暂时无法显示|违规 #202|PRIVATE_/)
})
test('manual and legacy null evaluations remain their real sources, while automatic missing or incomplete sources are never filled or sliced',async()=>{
  for(const value of [record({automatic_evaluation:null}),record({source:'legacy',legacy_remaining_only:true,automatic_evaluation:null})]){const html=await renderRestriction(value);assert.doesNotMatch(html,/触发限制的违规记录|三条来源数据|系统自动记录/)}
  const missing=await renderRestriction(automatic({automatic_evaluation:null}));assert.match(missing,/暂时无法显示完整的违规记录/);assert.doesNotMatch(missing,/决定时间|违规 #303/)
  for(const count of [2,4]){const entries=count===2?sources().slice(0,2):[...sources(),{...sources()[0],id:404,reason:'工程模拟实际多返来源'}],value=automatic();value.automatic_evaluation.source_violations=entries;const html=await renderRestriction(value);assert.match(html,/暂时无法显示完整的违规记录/);assert.equal((html.match(/违规 #/g)||[]).length,count);if(count===4)assert.match(html,/违规 #404/)}
  const broken=automatic();broken.automatic_evaluation.source_violations=[...sources().slice(0,2),null];const html=await renderRestriction(broken);assert.match(html,/暂时无法显示完整的违规记录/);assert.match(html,/这条违规记录暂时无法显示/);assert.equal((html.match(/违规 #/g)||[]).length,2)
})
test('later reads keep a historical evaluation window unchanged and show source revocation without dropping the consumed association',async()=>{
  const value=automatic({status:'released',released_at:'2026-11-01T10:00+08:00',release_reason:'工程模拟解除。'}),snapshot=structuredClone(value.automatic_evaluation),html=await renderRestriction(value)
  assert.deepEqual(value.automatic_evaluation,snapshot);assert.match(html,/已解除/);assert.match(html,/违规 #202[^<]*已撤销/);assert.match(html,/解除时间<\/th><td[^>]*>2026-11-01 10:00:00/);assert.match(html,/请重新预约/);assert.doesNotMatch(html,/解除。<[^>]*>。|资格已恢复/)
})
test('releasing the last old restriction can return a distinct automatic batch and still block booking',async()=>{
  let posts=0;const next=automatic(),page=await admin({releaseRestriction:async(id,body)=>{posts++;const released=record({status:'released',version:2,released_at:'2026-11-01T09:01+08:00',release_reason:body.reason,release_notification_id:901,release_notified_at:'2026-11-01T09:01+08:00'});page.setRows([released,next]);return{data:{operation_id:body.operation_id,restriction:released,effects:effects(),eligibility:eligibility([next])}}}})
  await page.loadList();await page.choose(page.items.value[0]);page.releaseForm.value=form();await page.act('release');assert.equal(posts,1);assert.equal(page.receipt.value.restriction.status,'released');assert.equal(page.receipt.value.eligibility.can_book,false);assert.equal(page.receipt.value.eligibility.active_restrictions[0].id,92);assert.match(eligibilityText(page.receipt.value.eligibility),/仍有有效/);assert.match(page.dialogs[0].children.find(node=>node.type==='details').children.map(node=>node.children).join(' '),/可能立即开始新的预约限制/);const html=await renderRestriction(page.receipt.value.eligibility.active_restrictions[0]);assert.match(html,/违规 #303/)
})


test('restriction management exposes separate view and release actions with spacing below the record', async () => {
  const source = await readFile(new URL('../src/components/admin/RestrictionManagement.vue', import.meta.url), 'utf8')
  assert.match(source, />查看详情</)
  assert.match(source, />选择解除</)
  assert.doesNotMatch(source, /查看管理详情\/选择解除/)
  assert.match(source, /class="record-actions"/)
  assert.match(source, /\.record-actions\{[^}]*margin-top:16px/)
  assert.match(source, /choose\(record,\{viewOnly:true\}\)/)
  assert.match(source, /selected && detailMode==='release'/)
  assert.match(source, /<section v-if="selected && detailMode==='view'" class="restriction-detail">[\s\S]*?<RestrictionRecord :record="selected" \/>[\s\S]*?<\/section>/)
  assert.match(source, /keepDraft:true,viewOnly:detailMode==='view'/)
  assert.doesNotMatch(source, /账号#/)
  assert.doesNotMatch(source, /记录版本\{\{record\.version\}\}/)
  assert.match(source, /<RestrictionRecord :record="record" summary-only \/>/)
})

test('admin restriction table shows only name and student number from subject and omits them for owner views', async () => {
  const html = await renderRestriction(record())
  assert.match(html, /姓名<\/th><td>模拟教职工<\/td>/)
  assert.match(html, /学号<\/th><td>S10<\/td>/)
  const ownerHtml = await renderRestriction(record({ subject: undefined }))
  assert.doesNotMatch(ownerHtml, /姓名|学号/)
})


test('restriction list summary keeps only the main fields while full details remain in the detail dialog', async () => {
  const summary = await renderRestriction(automatic(), false, true)
  for (const label of ['姓名', '学号', '限制原因', '生效时间', '截止时间']) assert.match(summary, new RegExp(label))
  assert.doesNotMatch(summary, /触发限制的违规记录|记录时间|预约调整时间|通知时间|违规 #303/)
  const full = await renderRestriction(automatic())
  assert.match(full, /触发限制的违规记录/)
  assert.match(full, /记录时间/)
  const management = await readFile(new URL('../src/components/admin/RestrictionManagement.vue', import.meta.url), 'utf8')
  assert.match(management, /<RestrictionRecord :record="record" summary-only \/>/)
  assert.match(management, /<RestrictionRecord :record="selected" \/>/)
  const releaseForm = management.match(/<form v-if="selected && detailMode==='release'"[\s\S]*?<\/form>/)?.[0] || ''
  for (const label of ['公开解除原因', '私有核实依据', '我已核实相关情况', '核对并仅解除此条']) assert.match(releaseForm, new RegExp(label))
  assert.doesNotMatch(releaseForm, /RestrictionRecord|仅解除限制|其他限制仍保留/)
})


test('restriction creation opens from the title row next to refresh', async () => {
  const source = await readFile(new URL('../src/components/admin/RestrictionManagement.vue', import.meta.url), 'utf8')
  assert.match(source, /class="title-actions"/)
  assert.match(source, /@click="openCreate">新增限制</)
  assert.match(source, /<SDialog :model-value="createOpen" title="新增预约限制"/)
  assert.doesNotMatch(source, /<form class="card write-form"/)
  const logic = await readFile(new URL('../src/composables/useRestrictionManagement.js', import.meta.url), 'utf8')
  assert.match(logic, /createOpen\.value\s*=\s*false/)
})

test('restriction detail hides private-note placeholders when no note was recorded', async () => {
  const source = await readFile(new URL('../src/components/admin/RestrictionManagement.vue', import.meta.url), 'utf8')
  assert.match(source, /v-if="selectedDetails\.verification_note"/)
  assert.match(source, /v-if="selectedDetails\.release_verification_note"/)
  assert.doesNotMatch(source, /原记录未留存/)
})
