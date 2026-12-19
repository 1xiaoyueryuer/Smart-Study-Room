import { ref } from 'vue'
import { validAppealDetail, reviewIntent } from './appealForm.js'
import { recordQuery, validRecordPage, recordFields } from './recordPage.js'
import { formatCampusDateTime } from './campusDateTime.js'

export function useAppealManagement({
  listAdminAppeals,
  getAdminAppeal,
  emit,
  reviewDialog
}) {


  const filters=ref({status:'submitted'}),appliedFilters=ref(null),snapshot=ref(null),snapshotQuery=ref(null),fields=recordFields('appeal',true)
  const items=ref([]),loaded=ref(false),loading=ref(false),error=ref(''),detail=ref(null),detailLoading=ref(false),detailError=ref(''),selectedId=ref(null),activeDetailTab=ref('original');let alive=true,listSequence=0,detailSequence=0
  const blank=()=>({decision:'',reason:'',verification_note:'',facts_confirmed:false})
  const drafts=new Map(),copyDraft=value=>JSON.parse(JSON.stringify(value))
  const reviewForm=ref(blank()),reviewing=ref(false),readPending=ref(false),reviewError=ref(''),receipt=ref(null)
  function subjectText(subject){
    const name=subject?.real_name||subject?.username||'未登记'
    const campus=subject?.campus_id||subject?.username||'未登记'
    return `${name} / ${campus}`
  }
  function timelineTime(value){const part=formatCampusDateTime(value).split(' ')[1];return part?part.slice(0,5):'—'}
  function timelineDate(value){const part=formatCampusDateTime(value).split(' ')[0];return part&&part!=='—'?part.slice(5):''}

  async function loadList(force = true, next) {
    if ((reviewing.value || readPending.value) && force !== true) return false
    const source = { ...(force === false ? filters.value : appliedFilters.value || filters.value) }
    let query
    try {
      query = recordQuery(source, force === false ? 1 : next || snapshot.value?.page || 1)
    } catch (failure) {
      error.value = failure.message
      return false
    }
    const ticket = ++listSequence
    loading.value = true
    error.value = ''
    try {
      const { data } = await listAdminAppeals(query)
      if (!alive || ticket !== listSequence) return false
      if (!validRecordPage(data, query)) throw new Error('管理申诉分页返回不完整')
      items.value = data.items
      appliedFilters.value = source
      snapshot.value = data
      snapshotQuery.value = query
      loaded.value = true
      const { page, page_size, status, ...otherFilters } = query
      emit('refreshed', status === 'submitted' && !Object.keys(otherFilters).length ? data.total : null)
      return true
    } catch (failure) {
      if (alive && ticket === listSequence) error.value = failure.message
      return false
    } finally {
      if (alive && ticket === listSequence) loading.value = false
    }
  }
  async function openDetail(id,{afterWrite=false,internal=false}={}){if((reviewing.value||readPending.value)&&!afterWrite&&!internal)return false;
    if(selectedId.value!==id){
      if(selectedId.value!==null){if(receipt.value?.appeal.id===selectedId.value)drafts.delete(selectedId.value);else drafts.set(selectedId.value,copyDraft(reviewForm.value))}
      reviewForm.value=copyDraft(drafts.get(id)||blank());reviewError.value='';receipt.value=null;activeDetailTab.value='original'
    }
    const ticket=++detailSequence;selectedId.value=id;if(!afterWrite)detail.value=null;detailLoading.value=true;detailError.value='';try{const response=await getAdminAppeal(id);if(!alive||ticket!==detailSequence)return;if(!validAppealDetail(response.data)||response.data.id!==id||!Number.isSafeInteger(response.data.subject?.id))throw new Error('管理申诉详情返回不完整');detail.value=response.data;if(afterWrite){readPending.value=false;reviewForm.value=blank()}}catch(failure){if(alive&&ticket===detailSequence)detailError.value=(afterWrite?'审核已保存，详情读取失败，请只重试读取，不要重新审核：':'')+failure.message}finally{if(alive&&ticket===detailSequence)detailLoading.value=false}}
  async function review(){if(reviewing.value||readPending.value||detailLoading.value||detailError.value||detail.value?.status!=='submitted')return
    let intent;try{intent=reviewIntent(reviewForm.value,detail.value.version)}catch(failure){reviewError.value=failure.message;return}
    const id=detail.value.id;reviewing.value=true;reviewError.value='';receipt.value=null
    try {
      const value = await reviewDialog.value.run(id, intent)
      if (!alive || !value) return
      receipt.value = value
      drafts.delete(id)
      if (selectedId.value === id) reviewForm.value = blank()
      readPending.value = true
      detail.value = value.appeal
      const listRefresh = loadList(true).then(refreshed => {
        if (alive && !refreshed) emit('reviewed')
      })
      await Promise.all([openDetail(id, { afterWrite: true }), listRefresh])
    }
    catch(failure){if(alive)reviewError.value=failure.message}
    finally{if(alive)reviewing.value=false}
  }
  function refreshDetail(){return openDetail(selectedId.value,{afterWrite:readPending.value})}
  function closeDetail(){
    if(reviewing.value||readPending.value)return
    if(selectedId.value!==null){
      if(receipt.value?.appeal.id===selectedId.value)drafts.delete(selectedId.value)
      else drafts.set(selectedId.value,copyDraft(reviewForm.value))
    }
    detailSequence++;selectedId.value=null;detail.value=null;detailError.value='';detailLoading.value=false;reviewError.value='';receipt.value=null
  }

  function dispose() {
    drafts.clear()
    alive = false
    listSequence++
    detailSequence++
  }
  return {
    filters, appliedFilters, snapshot, snapshotQuery, fields, items, loaded, loading, error,
    detail, detailLoading, detailError, selectedId, activeDetailTab,
    reviewForm, reviewing, readPending, reviewError, receipt,
    subjectText, timelineTime, timelineDate,
    loadList, openDetail, review, refreshDetail, closeDetail, dispose
  }
}
