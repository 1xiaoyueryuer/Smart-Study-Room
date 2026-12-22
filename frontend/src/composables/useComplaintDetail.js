import { computed, ref } from 'vue'
import { ownerComplaintActions } from './complaintForm.js'
import { complaintVisibilityPayload, visibilityLabels } from './complaintVisibility.js'

export function useComplaintDetail({
  props,
  getComplaint,
  withdrawComplaint,
  confirmComplaintFeedback,
  objectComplaintFeedback,
  respondComplaintFeedback,
  updateComplaintVisibility,
  confirmDialog,
  useServiceTargetClock,
  crypto
}) {

  const record=ref(null),loading=ref(false),error=ref(''),description=ref(''),submitting=ref(false),unknown=ref(false),readPending=ref(false),pending=ref(null),actionError=ref(''),writeNotice=ref('')
  const visibilityDraft = ref(null), visibilityPreview = ref(false), visibilityError = ref('')
  const responseDialogOpen=ref(false),responseOutcome=ref(''),responseRating=ref(null)
  const actions=computed(()=>ownerComplaintActions(record.value)),busy=computed(()=>submitting.value||unknown.value||readPending.value)
  const currentVisibility = computed(() => record.value?.status === 'withdrawn' ? 'private' : record.value?.visibility || 'private')
  const publicationCategory = computed(() => record.value?.type === 'occupation' ? 'occupation' : record.value?.service_kind)
  const publicationRoom = computed(() => record.value?.room_name ?? record.value?.context_snapshot?.room_name)
  const actionLabels={withdraw:'撤回投诉',confirm:'接受回复并结案',object:'提交异议',respond:'反馈处理结果'}
  const actionResults={withdraw:'投诉已撤回。',confirm:'已确认历史反馈并结案。',object:'异议已提交，将重新处理。',respond:'你的处理结果反馈已保存。'}
  const actionApis={withdraw:withdrawComplaint,confirm:confirmComplaintFeedback,object:objectComplaintFeedback,respond:respondComplaintFeedback}
  let sequence=0,scope=0,alive=true,promptedFeedbackKey=''
  const targetClock=useServiceTargetClock({records:computed(()=>record.value?[record.value]:[]),blocked:computed(()=>busy.value||loading.value),onDue:()=>load({preserve:true})})
  async function load({afterWrite=false,allowDuringWrite=false,preserve=false}={}){if((submitting.value||unknown.value)&&!afterWrite&&!allowDuringWrite)return false;const ticket=++sequence,id=props.id;loading.value=true;error.value='';if(!afterWrite&&!preserve)record.value=null
    try{const response=await getComplaint(id);if(alive&&ticket===sequence){if(String(response.data?.id)!==String(id)||!Array.isArray(response.data?.attachments)||!Array.isArray(response.data?.events))throw new Error('详情返回不完整');record.value=response.data;const feedbackKey=`${id}:${record.value.current_feedback?.id||''}`;if(record.value.status==='processed'&&record.value.allowed_actions?.includes('respond')&&feedbackKey!==promptedFeedbackKey){promptedFeedbackKey=feedbackKey;responseOutcome.value='';responseRating.value=null;responseDialogOpen.value=true}if(afterWrite){if(['object','respond'].includes(pending.value?.action))description.value='';pending.value=null;readPending.value=false}return true}}
    catch(failure){if(alive&&ticket===sequence)error.value=afterWrite?'暂时无法加载处理进度。':failure.message;return false}
    finally{if(alive&&ticket===sequence)loading.value=false}
  }
  async function sendPending(){const operation=JSON.parse(JSON.stringify(pending.value)),ticket=scope;actionError.value=''
    try{const response=await actionApis[operation.action](operation.id,operation.body);if(!alive||ticket!==scope)return;const value=response.data
      if(value?.operation_id!==operation.body.operation_id||!Number.isInteger(value.event_id)||String(value.complaint?.id)!==String(operation.id)||!Array.isArray(value.complaint?.events))throw new Error('操作回执不完整，请以原操作ID核对')
      unknown.value=false;readPending.value=true;record.value=value.complaint;writeNotice.value=actionResults[operation.action];if(operation.action==='respond')closeResponseDialog()
      await load({afterWrite:true})
    }catch(failure){if(!alive||ticket!==scope)return;unknown.value=failure.status==null||failure.status===408||failure.status>=500
      const autoClosed = failure.status === 409 && failure.details?.closure_type === 'auto_closed'
      actionError.value = unknown.value ? '暂时无法确认操作结果。'
        : autoClosed ? '反馈期限已过，系统已按未收到回应结案。'
        : failure.status === 409 ? '投诉状态已变化，请查看最新进度。'
        : failure.message
      if (!unknown.value && failure.status === 409) await load({ allowDuringWrite: true })
    }
  }
  async function act(action){if(busy.value||loading.value||error.value||!actions.value.includes(action)||!record.value)return
    const body={version:record.value.version,operation_id:crypto.randomUUID()}
    if(action==='object'){const text=description.value.trim();if(!text||text.length>2000){actionError.value='请填写1至2000字的异议说明';return}body.description=text}
    if(action==='respond'){
      if(!['resolved','unresolved'].includes(responseOutcome.value)){actionError.value='请选择问题是否已解决';return}
      body.outcome=responseOutcome.value
      if(responseOutcome.value==='unresolved'){const text=description.value.trim();if(!text||text.length>2000){actionError.value='请填写1至2000字的未解决说明';return}body.description=text}
      else if(responseRating.value!==null)body.rating=responseRating.value
    }
    pending.value={id:record.value.id,action,body,feedback_id:record.value.current_feedback?.id,deadline:record.value.current_feedback?.deadline};const ticket=scope;submitting.value=true;actionError.value='';writeNotice.value=''
    try{try{if(action!=='respond')await confirmDialog(action==='withdraw'?'撤回这条投诉？':action==='confirm'?'接受这次回复并结束投诉？':'提交异议后，工作人员会重新处理这条投诉。',actionLabels[action],{type:'warning'})}catch{return}
      if(alive&&ticket===scope)await sendPending()
    }finally{if(alive&&ticket===scope)submitting.value=false}
  }
  function openResponseDialog(){if(actions.value.includes('respond')&&!busy.value)responseDialogOpen.value=true}
  function closeResponseDialog(){responseDialogOpen.value=false}
  async function retryUnknown(){if(!unknown.value||submitting.value||!pending.value)return;submitting.value=true;try{await sendPending()}finally{if(alive)submitting.value=false}}
  async function refresh() {
    if (submitting.value || unknown.value) return
    const read = await load({ afterWrite: readPending.value, preserve: !!visibilityDraft.value })
    if (read && visibilityDraft.value && visibilityError.value) visibilityDraft.value.version = record.value.version
    return read
  }
  function editVisibility() {
    if (!record.value || record.value.status === 'withdrawn' || busy.value || loading.value || error.value) return
    visibilityError.value = ''
    visibilityDraft.value = {
      version: record.value.version,
      visibility: record.value.visibility || 'private',
      summary: record.value.public_summary || '',
      details: record.value.public_details || '',
      photoIds: [...(record.value.public_attachment_ids || [])]
    }
  }
  function cancelVisibility() {
    visibilityDraft.value = null
    visibilityPreview.value = false
    visibilityError.value = ''
  }
  async function saveVisibility({ confirmed = false } = {}) {
    if (!visibilityDraft.value || !record.value || record.value.status === 'withdrawn' || busy.value || loading.value || error.value) return
    visibilityError.value = ''
    const draft = visibilityDraft.value
    let fields
    try {
      fields = complaintVisibilityPayload(draft.visibility, draft.summary, draft.details, draft.photoIds)
    } catch (failure) {
      visibilityError.value = failure.message
      return
    }
    if (fields.visibility === 'campus' && !confirmed) {
      visibilityPreview.value = true
      return
    }
    const id = record.value.id
    const ticket = scope
    const current = () => alive && ticket === scope
    const matches = value => {
      const photoIds = value?.public_attachment_ids ?? []
      return String(value?.id) === String(id) && value.visibility === fields.visibility &&
        value.public_summary === fields.public_summary && (value.public_details ?? null) === fields.public_details &&
        Array.isArray(photoIds) && photoIds.length === fields.public_attachment_ids.length &&
        fields.public_attachment_ids.every(id => photoIds.includes(id))
    }
    const saved = () => {
      cancelVisibility()
      writeNotice.value = '可见范围已保存。'
    }
    submitting.value = true
    writeNotice.value = ''
    try {
      const { data } = await updateComplaintVisibility(id, { version: draft.version, ...fields })
      if (!current()) return
      if (!matches(data) || !Number.isSafeInteger(data.version) || !Array.isArray(data.attachments) || !Array.isArray(data.events)) {
        throw new Error('暂时无法确认可见范围是否已保存。')
      }
      record.value = data
      saved()
    } catch (failure) {
      if (!current()) return
      const conflict = failure.status === 409
      if (conflict || failure.status == null || failure.status === 408 || failure.status >= 500) {
        const read = await load({ allowDuringWrite: true, preserve: true })
        if (!current()) return
        if (read && record.value.status === 'withdrawn') {
          cancelVisibility()
          actionError.value = '这条求助已撤回。'
          return
        }
        if (read && matches(record.value)) {
          saved()
          return
        }
        if (read) draft.version = record.value.version
        visibilityError.value = read
          ? '请核对当前可见范围，再保存你的修改。'
          : '暂时无法确认可见范围是否已保存，草稿已保留。'
      } else {
        visibilityError.value = failure.message
      }
    } finally {
      if (current()) submitting.value = false
    }
  }
  function confirmVisibility() {
    if (!visibilityPreview.value) return
    visibilityPreview.value = false
    return saveVisibility({ confirmed: true })
  }
  function onIdChange() {
    scope++
    sequence++
    record.value = null
    pending.value = null
    submitting.value = false
    unknown.value = false
    readPending.value = false
    description.value = ''
    responseDialogOpen.value = false
    responseOutcome.value = ''
    responseRating.value = null
    promptedFeedbackKey = ''
    actionError.value = ''
    writeNotice.value = ''
    cancelVisibility()
    void load()
  }
  function dispose() {
    alive = false
    sequence++
    scope++
  }
  return {
    record, loading, error, description, submitting, unknown, readPending, pending, actionError, writeNotice,
    visibilityDraft, visibilityPreview, visibilityError, responseDialogOpen, responseOutcome, responseRating,
    actions, busy, currentVisibility, publicationCategory, publicationRoom, actionLabels, targetClock,
    load, act, openResponseDialog, closeResponseDialog, retryUnknown, refresh, editVisibility, cancelVisibility, saveVisibility, confirmVisibility,
    onIdChange, dispose
  }
}
