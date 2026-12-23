import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFile} from 'node:fs/promises'
import * as vue from 'vue'
import * as ssr from 'vue/server-renderer'
import {parse,compileTemplate} from '@vue/compiler-sfc'
import {createRecordPager} from '../src/composables/recordPage.js'
import {offsetInstant} from '../src/composables/restrictionForm.js'
import {formatCampusDateTime} from '../src/composables/campusDateTime.js'
import * as adminAuditLogic from '../src/composables/useAdminAudit.js'
import * as auditPresentation from '../src/composables/auditPresentation.js'
const meta=(id=1,extra={})=>({id,actor_id:null,actor_username:null,action:'reservation.complete',object_type:'reservation',object_id:'0070',reason:'公开操作依据',occurred_at:'2026-10-30T20:00+08:00',redaction:{omitted_fields:2,truncated_values:1,redacted_values:1,omitted_items:3,notice:'部分字段已脱敏或省略'},...extra})
const pageData=(query,items=[meta()],total=45)=>({items,total,page:query.page,page_size:query.page_size,server_now:'2026-10-30T20:00+08:00'})
const detail=id=>({...meta(id),before_values:{status:'pending',version:1},after_values:{status:'checked_in',version:2},private_note:'DO_NOT_RENDER',subject:{campus_id:'DO_NOT_RENDER'}})
async function component(overrides={}){const calls=[],cleanup=[],api={listAuditEvents:async query=>{calls.push(['list',structuredClone(query)]);return{data:pageData(query)}},getAuditEvent:async id=>{calls.push(['detail',id]);return{data:detail(id)}},...overrides},source=(await readFile(new URL('../src/components/admin/AdminAudit.vue',import.meta.url),'utf8')).split('<script setup>')[1].split('</script>')[0],context=vm.createContext({defineExpose(){}}),module=new vm.SourceTextModule(source+'\nexport {pager,items,loading,error,filters,snapshot,snapshotQuery,selected,detail,detailLoading,detailError,open,fields,actorText,actionText,objectText,presentation,auditObjectText,auditReason,queryForAudit,validMeta,validRedaction,formatCampusDateTime}',{context});await module.link(specifier=>{const values=specifier==='vue'?{...vue,onMounted(){},onBeforeUnmount:fn=>cleanup.push(fn)}:specifier==='../../api/audit'?api:specifier.endsWith('/recordPage.js')?{createRecordPager}:specifier.endsWith('/restrictionForm.js')?{offsetInstant}:specifier.endsWith('/campusDateTime.js')?{formatCampusDateTime}:specifier.endsWith('/auditPresentation.js')?auditPresentation:specifier.endsWith('/useAdminAudit.js')?adminAuditLogic:{default:{}};return new vm.SyntheticModule(Object.keys(values),function(){for(const[k,v]of Object.entries(values))this.setExport(k,v)},{context})});await module.evaluate();return{...module.namespace,calls,cleanup,context}}
test('audit adapters expose only the two read-only GET paths and exact filter parameters',async()=>{
 const calls=[],context=vm.createContext({}),module=new vm.SourceTextModule(await readFile(new URL('../src/api/audit.js',import.meta.url),'utf8'),{context});await module.link(()=>new vm.SyntheticModule(['default'],function(){this.setExport('default',{get:(...args)=>calls.push(args)})},{context}));await module.evaluate();const query={page:2,page_size:20,actor_id:3,object_type:'reservation',object_id:'0070',action:'reservation.complete'};module.namespace.listAuditEvents(query);module.namespace.getAuditEvent(9);assert.equal(calls[0][0],'/admin/audit-events');assert.equal(calls[0][1].params,query);assert.equal(calls[1][0],'/admin/audit-events/9');assert.deepEqual(Object.keys(module.namespace),['getAuditEvent','listAuditEvents'])
})
test('audit full server totals and exact string object IDs survive combined filter, next page and refresh',async()=>{
 const p=await component();p.filters.value={date_from:'2026-10-01',date_to:'2026-10-30',actor_search:'202630001',object_type:'reservation',object_id:'0070',action:'reservation.complete'};await p.pager.apply();assert.equal(p.snapshot.value.total,45);assert.equal(p.items.value.length,1);await p.pager.turn(2);p.filters.value.object_id='new unsent';await p.pager.refresh();const query=p.calls.at(-1)[1];assert.equal(query.actor_search,'202630001');assert.equal(query.object_id,'0070');assert.equal(query.page,2);assert.equal(query.date_from,'2026-10-01');assert.equal(p.actorText(meta()),'系统');assert.equal(p.actionText('reservation.complete'),'使用结束结算');assert.equal(p.actionText('violation.register_manual'),'人工登记违规');assert.equal(p.actionText('legacy.unknown'),'其他操作')
})
test('list error preserves last successful query and rows; exact actor validation prevents malformed requests',async()=>{
 let broken=false;const calls=[],p=await component({listAuditEvents:async query=>{calls.push(query);if(broken)throw new Error('503');return{data:pageData(query)}}});await p.pager.refresh();const previous=p.snapshot.value,query=p.snapshotQuery.value;broken=true;p.filters.value={actor_id:'4'};await p.pager.apply();assert.equal(p.snapshot.value,previous);assert.equal(p.snapshotQuery.value,query);assert.match(p.error.value,/503/);const count=calls.length;p.filters.value={actor_id:'0'};await p.pager.apply();assert.equal(calls.length,count);assert.match(p.error.value,/正整数/);assert.equal(p.snapshot.value,previous)
})
test('detail switches clear old data, errors and late reads cannot display another selected audit event',async()=>{
 const pending=[],p=await component({getAuditEvent:id=>new Promise((resolve,reject)=>pending.push({id,resolve,reject}))});const first=p.open(1);assert.equal(p.detail.value,null);const second=p.open(2);pending[1].resolve({data:detail(2)});await second;pending[0].resolve({data:detail(1)});await first;assert.equal(p.selected.value,2);assert.equal(p.detail.value.id,2);const missing=p.open(3);assert.equal(p.detail.value,null);pending[2].reject(new Error('记录不存在404'));await missing;assert.match(p.detailError.value,/404/);assert.equal(p.detail.value,null);const leaving=p.open(4);p.cleanup.forEach(fn=>fn());pending[3].resolve({data:detail(4)});await leaving;assert.equal(p.detail.value,null)
})
test('safe detail requires exact metadata and all nonnegative redaction counters instead of fabricating complete raw data',async()=>{
 const p=await component({getAuditEvent:async id=>({data:{...detail(id),redaction:{omitted_fields:0,truncated_values:0,notice:'missing counters'}}})});await p.open(1);assert.equal(p.detail.value,null);assert.match(p.detailError.value,/安全投影不完整/);for(const patch of [{omitted_fields:-1},{redacted_values:'0'},{omitted_items:null}])assert.equal(p.validRedaction({...meta().redaction,...patch}),false);assert.equal(p.validMeta(meta()),true)
})
async function auditHtml(page) {
  const source = await readFile(new URL('../src/components/admin/AdminAudit.vue', import.meta.url), 'utf8')
  const { descriptor } = parse(source)
  const compiled = compileTemplate({ source: descriptor.template.content, filename: 'AdminAudit.vue', id: 'audit-safe', ssr: true, ssrCssVars: [] })
  assert.equal(compiled.errors.length, 0)
  const module = new vm.SourceTextModule(compiled.code, { context: page.context })
  await module.link(specifier => {
    const values = specifier === 'vue' ? vue : ssr
    return new vm.SyntheticModule(Object.keys(values), function () {
      for (const [key, value] of Object.entries(values)) this.setExport(key, value)
    }, { context: page.context })
  })
  await module.evaluate()
  const app = vue.createSSRApp({ setup: () => page, ssrRender: module.namespace.ssrRender })
  for (const name of ['SButton', 'SBanner', 'RecordFilters', 'RecordPageControls']) app.component(name, { render: () => null })
  app.component('SDialog', { setup(_, { slots }) { return () => vue.h('div', slots.default?.()) } })
  return { html: await ssr.renderToString(app), source }
}

test('audit displays business values and omits technical fields and projection diagnostics', async () => {
  const page = await component()
  await page.pager.refresh()
  await page.open(1)
  const { html, source } = await auditHtml(page)
  assert.match(html, /系统/)
  assert.match(html, /预约 · #0070/)
  assert.match(html, /状态<\/td><td>待签到<\/td><td>使用中/)
  assert.match(html, /<summary>查看变更记录<\/summary>/)
  assert.match(html, /部分内容已省略或脱敏/)
  assert.doesNotMatch(html, /pending|checked_in|DO_NOT_RENDER|version|省略字段|省略数组项|截断值|脱敏值/)
  assert.doesNotMatch(source, /<pre|request\.post|request\.put/)
})

test('a system timeout shows the work order and business deadline without a snapshot or the detection reason', async () => {
  const row = {
    ...meta(1, { action: 'complaint.target_overdue', object_type: 'complaint', object_id: '22', reason: '内部检测登记说明' }),
    before_values: {},
    after_values: { kind: 'acceptance', due_at: '2026-10-30T09:00:00Z', detected_at: '2026-10-30T09:15:00Z', source: 'legacy_derived' }
  }
  const page = await component({ getAuditEvent: async () => ({ data: row }) })
  await page.open(1)
  const { html } = await auditHtml(page)
  assert.match(html, /工单超时/)
  assert.match(html, /SQ-000022/)
  assert.match(html, /受理截止时间<\/span>2026-10-30 17:00:00/)
  assert.doesNotMatch(html, /查看变更记录|内部检测登记说明|操作理由|legacy_derived|detected_at|2026-10-30 17:15:00/)
})

test('opening hours use business labels when the safe projection omits individual hours', () => {
  const change = auditPresentation.auditDetailPresentation({
    ...meta(),
    before_values: { weekly: [{ weekday: 1, windows: [] }], exceptions: { hidden: true } },
    after_values: { weekly: [{ weekday: 1, windows: [{}] }], status: 'constructor', version: 2 }
  })
  assert.deepEqual(change.changes, [{ label: '星期一', before: '闭馆', after: '开放' }])
})
