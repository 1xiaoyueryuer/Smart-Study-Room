import { computed, nextTick, ref } from 'vue'
import { complaintStatuses, verificationOutcomes, complaintDisplayType, complaintNumber, positiveId, verificationPayload, feedbackPayload, serviceProgressPayload, impactScopeText } from './complaintForm.js'
import { recordQuery, validRecordPage, recordFields } from './recordPage.js'
import { formatCampusDateTime } from './campusDateTime.js'

export function useComplaintManagement({
  listAdminComplaints,
  getAdminComplaint,
  acceptComplaint,
  recordComplaintVerification,
  feedbackComplaint,
  recordComplaintServiceProgress,
  registerEventViolation,
  listUsers,
  getRooms,
  confirmDialog,
  useServiceTargetClock,
  emit,
  crypto,
  documentRef
}) {

  const scopeOptions=[{value:'',label:'全部类型'},{value:'occupation',label:'预约与座位问题'},{value:'facility_repair',label:'设施报修'},{value:'other_service',label:'其他服务问题'}]
  const sortableColumns=[{key:'ticket_no',label:'工单编号'},{key:'type',label:'诉求类型'},{key:'priority',label:'优先级'},{key:'status',label:'状态'},{key:'submitted_at',label:'提交时间'},{key:'reporter',label:'申请人'},{key:'service_target',label:'服务目标'}]

  const baseFields=recordFields('complaint',false)
  const snapshot=ref(null),snapshotQuery=ref(null),fields=computed(()=>baseFields.map(field=>{
    if(field.key==='type')return {key:'scope',label:'诉求类型',options:scopeOptions}
    if(field.key==='room_id')return {...field,label:'自习室',options:roomOptions.value}
    return field
  }))
  const defaultFilters=()=>({status:null,scope:'',room_id:null,priority:null})
  const filters=ref(defaultFilters()),appliedFilters=ref(null),items=ref([]),loaded=ref(false),listLoading=ref(false),listError=ref('')
  const sort=ref({key:'submitted_at',direction:'desc'})
  const repairScope=computed(()=>filters.value.scope==='facility_repair')
  const appliedSummary=computed(()=>{if(!appliedFilters.value)return '';const value=appliedFilters.value;const scope=scopeOptions.find(option=>option.value===value.scope)?.label||'全部类型';const room=roomOptions.value.find(option=>option.value===value.room_id)?.label;return `已应用：${scope} / ${complaintStatuses[value.status]||'全部状态'} / ${room||(value.room_id?'所选自习室':'全部自习室')}${value.priority?' / '+value.priority+'级':''}`})
  function setLevel(level){if(listLoading.value)return;filters.value={...filters.value,priority:level};void loadList(false)}
  function setFilters(value){filters.value=value}
  function sortIndicator(key){return sort.value.key!==key?'↕':sort.value.direction==='asc'?'↑':'↓'}
  function sortButtonLabel(column){const direction=sort.value.key===column.key?(sort.value.direction==='asc'?'升序':'降序'):'未排序';return `${column.label}，当前${direction}，点击切换排序`}
  function changeSort(key){if(listLoading.value||busy.value)return false;sort.value=sort.value.key===key?{key,direction:sort.value.direction==='asc'?'desc':'asc'}:{key,direction:'asc'};return loadList(true,1)}

  const selectedId=ref(null),detail=ref(null),detailLoading=ref(false),detailError=ref(''),users=ref([]),rooms=ref([]),optionsError=ref('')
  const sourceEventId=ref(null),activeDetailTab=ref('details')
  const submitting=ref(false),unknown=ref(false),readPending=ref(false),actionError=ref(''),writeNotice=ref(''),pending=ref(null)
  const busy=computed(()=>submitting.value||unknown.value||readPending.value)
  const blank=()=>({outcome:'',occurred_at:'',public_note:'',private_note:'',subject_user_id:null,identity_confirmed:false,identity_basis:'',facts_confirmed:false,valid_reservation_confirmed:false})
  const form=ref(blank()),feedbackForm=ref({result:'',basis:''}),triageForm=ref({initialArrangement:''}),repairProgressForm=ref({stage:'handoff',maintenance_channel:'',handed_off_at:'',public_note:''}),violationReasons=ref({})
  const repairHandoff=computed(()=>detail.value?.admin_events?.find(event=>event.type==='service_progress'&&event.service_progress_stage==='handoff')||null)
  const outcomeOptions=computed(()=>Object.entries(verificationOutcomes).filter(([value])=>detail.value?.type==='occupation'?value!=='service_verified':!['cooperated','verified_refusal'].includes(value)).map(([value,label])=>({value,label})))
  const occupancy=computed(()=>['cooperated','verified_refusal'].includes(form.value.outcome))
  const subjectOptions=computed(()=>[{value:null,label:'身份未知，不关联账号'},...users.value.filter(user=>!occupancy.value||user.id!==detail.value?.reporter?.id).map(user=>({value:user.id,label:`#${user.id} ${user.real_name} · ${user.username} · ${user.campus_id || '校园编号未登记'}${user.status==='active'?'':'（账号已禁用，仍可核实身份）'}`}))])
  const roomOptions=computed(()=>[{value:'',label:'全部自习室'},...rooms.value.map(room=>({value:room.id,label:room.name}))])
  let alive=true,listSequence=0,detailSequence=0,scope=0
  const copy=value=>JSON.parse(JSON.stringify(value))
  function timelineTime(value){const part=formatCampusDateTime(value).split(' ')[1];return part?part.slice(0,5):'—'}
  function timelineDate(value){const part=formatCampusDateTime(value).split(' ')[0];return part&&part!=='—'?part.slice(5):''}
  function adminEventType(event){if(event.type==='confirmed')return event.public_note?.includes('已解决')?'用户反馈已解决':'历史反馈确认';if(event.type==='objected')return event.public_note?.includes('仍未解决')?'用户反馈仍未解决':'历史反馈异议';return ({submitted:'本人提交',accepted:'受理与初步安排',verification:'核实',feedback:'处理结果已发送',service_progress:event.service_progress_stage==='handoff'?'维修渠道交接':'维修进度',withdrawn:'本人撤回',auto_closed:'系统自动结案'})[event.type]||event.type}
  function locationText(record){const context=record?.context_snapshot;if(!context)return '未登记';const parts=[context.building,context.location,context.room_name].filter(Boolean);if(context.seat_no)parts.push('座位 '+context.seat_no);return parts.length?parts.join(' · '):'未登记'}
  function explicitInstant(value){
    const match=typeof value==='string'&&value.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?([+-]\d{2}:\d{2})$/)
    if(!match)return null
    const whole=Date.parse(`${match[1]}:${match[2]||'00'}${match[4]}`)
    return Number.isFinite(whole)?BigInt(whole)*1000000n+BigInt((match[3]||'').padEnd(9,'0')):null
  }
  const targetClock=useServiceTargetClock({records:computed(()=>[...items.value,...(detail.value?[detail.value]:[])]),blocked:computed(()=>busy.value||listLoading.value||detailLoading.value),onDue:()=>Promise.all([loadList(true),selectedId.value?readDetail(selectedId.value):Promise.resolve()])})
  async function loadOptions(){optionsError.value='';try{const [accounts,resources]=await Promise.all([listUsers(),getRooms()]);if(alive){users.value=accounts.data;rooms.value=resources.data}}catch(failure){if(alive)optionsError.value=failure.message}}
  async function loadList(force=true,next){if(busy.value&&force!==true)return false;const ticket=++listSequence,source=force===false?filters.value:appliedFilters.value||filters.value;const backend={...source},scope=backend.scope;delete backend.scope;if(scope==='occupation')backend.type='occupation';else if(scope==='facility_repair'){backend.type='service';backend.service_kind='facility_repair'}else if(scope==='other_service'){backend.type='service';backend.service_kind='other_service'}if(scope!=='facility_repair')delete backend.priority;backend.sort_by=sort.value.key;backend.sort_direction=sort.value.direction;let query;try{query=recordQuery(backend,force===false?1:next||snapshot.value?.page||1)}catch(e){listError.value=e.message;return false}listLoading.value=true;listError.value='';try{const {data}=await listAdminComplaints(query);if(!alive||ticket!==listSequence)return false;if(!validRecordPage(data,query))throw new Error('管理投诉分页返回不完整');items.value=data.items;appliedFilters.value={...source};snapshot.value=data;snapshotQuery.value={...query};loaded.value=true;emit('refreshed');return true}catch(failure){if(alive&&ticket===listSequence)listError.value=failure.message;return false}finally{if(alive&&ticket===listSequence)listLoading.value=false}}
  async function readDetail(id,{afterWrite=false}={}){const ticket=++detailSequence;detailLoading.value=true;detailError.value=''
    try{const response=await getAdminComplaint(id);if(!alive||ticket!==detailSequence)return false;const value=response.data;if(value?.id!==id||!Array.isArray(value.admin_events)||!Number.isInteger(value.version))throw new Error('管理详情返回不完整');detail.value=value
      if(!afterWrite)activeDetailTab.value='details'
      if(afterWrite){readPending.value=false;if(pending.value?.action==='verification')form.value=blank();if(pending.value?.action==='feedback')feedbackForm.value={result:'',basis:''};if(pending.value?.action==='accept')triageForm.value={initialArrangement:''};if(['accept','service_progress'].includes(pending.value?.action)&&value?.service_kind==='facility_repair')repairProgressForm.value=serviceProgressDraft(value);if(pending.value?.action==='violation')delete violationReasons.value[pending.value.event_id];pending.value=null}return true
    }catch(failure){if(alive&&ticket===detailSequence)detailError.value=(afterWrite?'操作已保存，详情读取失败，请重试读取，不要重复写入：':'')+failure.message;return false}
    finally{if(alive&&ticket===detailSequence)detailLoading.value=false}
  }
  function serviceProgressDraft(value){const handoff=value?.admin_events?.find(event=>event.type==='service_progress'&&event.service_progress_stage==='handoff');return handoff?{stage:'progress',maintenance_channel:handoff.maintenance_channel,handed_off_at:String(handoff.handoff_at||'').replace(/(?:Z|[+-]\d{2}:\d{2})$/,''),public_note:''}:{stage:'handoff',maintenance_channel:'',handed_off_at:'',public_note:''}}
  async function openDetail(id, eventId=null){
    if(busy.value)return
    scope++;selectedId.value=id;sourceEventId.value=eventId;activeDetailTab.value='details';detail.value=null;form.value=blank();feedbackForm.value={result:'',basis:''};triageForm.value={initialArrangement:''};repairProgressForm.value=serviceProgressDraft(null);violationReasons.value={};actionError.value='';writeNotice.value='';pending.value=null
    const result=await readDetail(id)
    if(result&&detail.value?.service_kind==='facility_repair')repairProgressForm.value=serviceProgressDraft(detail.value)
    if(result&&eventId){
      await nextTick()
      if(alive&&selectedId.value===id&&sourceEventId.value===eventId){
        documentRef?.getElementById(`complaint-source-event-${eventId}`)?.scrollIntoView({block:'nearest'})
      }
    }
    return result
  }
  function changeOutcome(value){if(busy.value)return;form.value.outcome=value
    if(value==='identity_pending'){form.value.subject_user_id=null;form.value.identity_confirmed=false}
    if(['cooperated','verified_refusal'].includes(value)&&form.value.subject_user_id===detail.value?.reporter?.id){form.value.subject_user_id=null;form.value.identity_confirmed=false}
  }
  function changeSubject(value){if(busy.value)return;form.value.subject_user_id=value;form.value.identity_confirmed=false;form.value.identity_basis=''}
  async function sendPending(){actionError.value='';const operation=copy(pending.value),ticket=scope
    try{const response=await (operation.action==='violation'?registerEventViolation(operation.event_id,operation.body):({accept:acceptComplaint,verification:recordComplaintVerification,feedback:feedbackComplaint,service_progress:recordComplaintServiceProgress})[operation.action](operation.id,operation.body))
      if(!alive||ticket!==scope)return
      const value=response.data
      if(operation.action==='violation'){
        const violation=value?.violation
        if(value?.operation_id!==operation.body.operation_id||!Number.isSafeInteger(violation?.id)||violation.id<=0||violation.source_event_id!==operation.event_id||violation.user_id!==operation.fact.user_id||violation.reservation_id!==operation.fact.reservation_id||violation.type!=='occupation_refusal'||violation.source!=='manual'||violation.reason!==operation.body.reason||explicitInstant(violation.occurred_at)===null||explicitInstant(violation.occurred_at)!==explicitInstant(operation.fact.occurred_at)||!Number.isSafeInteger(violation.notification_id)||violation.notification_id<=0||explicitInstant(violation.notified_at)===null)throw new Error('违规登记回执不完整，请以原操作ID核对')
        unknown.value=false;readPending.value=true
        writeNotice.value=`违规#${violation.id}已登记${value.replayed?'（原操作幂等回执）':''}，请核对刷新后的登记状态；服务端将按累计规则和当前有效限制统一评估，以实际限制记录与资格为准。`
      }else{
        if(value?.operation_id!==operation.body.operation_id||!Number.isInteger(value.event_id)||value.event_id<=0||value.complaint?.id!==operation.id||!Number.isInteger(value.complaint.version)||!Array.isArray(value.complaint.admin_events))throw new Error('写入回执不完整，请以原操作ID核对')
        unknown.value=false;readPending.value=true;detail.value=value.complaint
        const actionNote=operation.action==='service_progress'?'维修进度为管理员自报，不代表外部维修或现场结果已经核验。':operation.action==='verification'?'核实内容为管理员自报；配合纠正提醒不计违规。':'受理不代表维修完成。'
        writeNotice.value=`${operation.action==='service_progress'?'维修交接/公开进度':'操作'}已保存${value.replayed?'（原操作幂等回执）':''}，事件#${value.event_id}；当前${complaintStatuses[value.complaint.status] || value.complaint.status}。${actionNote}`
      }
      await Promise.all([readDetail(operation.id,{afterWrite:true}),loadList(true)])
      if(alive&&ticket===scope&&listError.value)emit('refreshed')
    }catch(failure){if(!alive||ticket!==scope)return;unknown.value=failure.status==null||failure.status===408||failure.status>=500
      actionError.value=unknown.value?(operation.action==='violation'?'写入结果尚未确认，原事件、公开依据和操作ID已锁定；请主动以同一操作ID重试核对，不要另建操作。':'写入结果尚未确认，原动作、版本、内容和操作ID已锁定；请主动以同一操作ID重试核对，不要另建操作。'):failure.message
      if(!unknown.value&&failure.status===409){
        if(operation.action==='violation'){
          const existing=failure.details?.existing_violation_id
          actionError.value=actionError.value.replace(/[。.!！?？]+$/u,'')+(Number.isSafeInteger(existing)&&existing>0?`；已有违规#${existing}`:'')+'。已请求刷新真实登记状态，公开依据草稿保留；请勿重复登记同一事实。'
        }else actionError.value+='。请查看刷新后的真实进度和版本，本次未重复执行；核实草稿保留。'
        await Promise.all([readDetail(operation.id),loadList(true)])
      }
    }
  }
  async function act(action){if(busy.value||detailLoading.value||detailError.value||!detail.value)return
    if((action==='accept'&&detail.value.status!=='submitted')||(action==='verification'&&detail.value.status!=='processing')||(action==='service_progress'&&(detail.value.status!=='processing'||detail.value.service_kind!=='facility_repair'))||(action==='feedback'&&(detail.value.status!=='processing'||!detail.value.admin_allowed_actions?.includes('feedback'))))return
    let payload={}
    try{if(action==='verification')payload=verificationPayload(form.value,detail.value);if(action==='feedback')payload=feedbackPayload(feedbackForm.value);if(action==='accept'&&['facility_repair','other_service'].includes(detail.value.service_kind)){const initial_arrangement=triageForm.value.initialArrangement.trim();if(!initial_arrangement||initial_arrangement.length>1000)throw new Error('服务问题受理时须填写1至1000字的公开初步安排');payload={initial_arrangement}}if(action==='service_progress')payload=serviceProgressPayload(repairProgressForm.value)}catch(failure){actionError.value=failure.message;return}
    pending.value={id:detail.value.id,action,body:{...payload,version:detail.value.version,operation_id:crypto.randomUUID()}}
    const ticket=scope;submitting.value=true;actionError.value=''
    try{try{await confirmDialog(action==='accept'?'确认受理并开始核查？首受理人与公开初步安排将留痕；受理不代表维修完成。':action==='feedback'?'确认发送本次处理结果？结果与依据将公开给投诉人，工单随即标记为已处理。用户可在七天内反馈是否解决；请勿复制私有身份或核实资料。':action==='service_progress'?'确认追加维修交接/公开进度？这记录管理员自报，不代表系统核验了外部维修或现场结果。':'确认追加这条核实记录？已有事件不会被覆盖；本次不登记违规或处罚。','确认管理操作',{type:'warning'})}catch{return}
      if(alive&&ticket===scope)await sendPending()
    }finally{if(alive&&ticket===scope)submitting.value=false}
  }
  async function actViolation(event){
    if(busy.value||detailLoading.value||detailError.value||!detail.value||event.outcome!=='verified_refusal'||event.violation_registration?.eligible!==true||event.violation_registration.existing_violation)return
    const reason=String(violationReasons.value[event.id]||'').trim()
    if(!reason||reason.length>1000){actionError.value='请独立填写1至1000字面向被登记者的公开事实依据，不要复制私有核实资料';return}
    pending.value={id:detail.value.id,action:'violation',event_id:event.id,body:{operation_id:crypto.randomUUID(),reason},fact:{user_id:event.subject?.id,reservation_id:detail.value.reservation_id,occurred_at:event.occurred_at}}
    const operation=copy(pending.value),ticket=scope;submitting.value=true;actionError.value='';writeNotice.value=''
    try{try{await confirmDialog(`被登记者：#${event.subject?.id} ${event.subject?.real_name} / ${event.subject?.username}。原预约：#${detail.value.reservation_id}，${detail.value.context_snapshot?.room_name||''} / ${detail.value.context_snapshot?.seat_no||''}。事实发生：${event.occurred_at}。公开事实依据：\n${operation.body.reason}\n\n确认从该不可改核实事件登记拒不配合占座违规？事实由管理员据实核实记录，登记后由服务端按累计规则和当前有效限制统一评估，以实际限制记录与资格为准。`,'确认独立登记违规',{type:'warning'})}catch{return}
      if(alive&&ticket===scope)await sendPending()
    }finally{if(alive&&ticket===scope)submitting.value=false}
  }
  async function retryUnknown(){if(!unknown.value||submitting.value||!pending.value)return;submitting.value=true;try{await sendPending()}finally{if(alive)submitting.value=false}}
  function refreshDetail(){if(submitting.value||unknown.value||!selectedId.value)return;return readDetail(selectedId.value,{afterWrite:readPending.value})}
  function closeDetail(){if(busy.value)return;detailSequence++;selectedId.value=null;sourceEventId.value=null;detail.value=null;detailError.value='';detailLoading.value=false;actionError.value='';writeNotice.value='';pending.value=null}



  function dispose() {
    alive = false
    scope++; listSequence++; detailSequence++
  }
  return {
    scopeOptions, sortableColumns, sort, baseFields, snapshot, snapshotQuery, fields, filters, appliedFilters,
    items, loaded, listLoading, listError, repairScope, appliedSummary,
    sortIndicator, sortButtonLabel, changeSort,
    selectedId, detail, detailLoading, detailError, users, rooms, optionsError,
    sourceEventId, activeDetailTab, submitting, unknown, readPending, actionError, writeNotice, pending, busy,
    form, feedbackForm, triageForm, repairProgressForm, violationReasons,
    repairHandoff, outcomeOptions, occupancy, subjectOptions, roomOptions,
    timelineTime, timelineDate, adminEventType, locationText, explicitInstant, targetClock,
    loadOptions, loadList, readDetail, serviceProgressDraft, openDetail, changeOutcome, changeSubject,
    act, actViolation, retryUnknown, refreshDetail, closeDetail, setLevel, setFilters, dispose
  }
}
