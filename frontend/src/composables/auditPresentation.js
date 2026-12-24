import { formatCampusDateTime } from './campusDateTime.js'
import { complaintNumber, complaintStatuses, reservationStatuses } from './complaintForm.js'
import { ROLE_LABELS, ZONE_LABELS } from './domainLabels.js'

const statuses = {
  active: '生效', disabled: '已禁用', revoked: '已撤销', released: '已解除', expired: '已到期',
  enabled: '启用', available: '可用', maintenance: '维护中', cancelled: '已取消',
  approved: '已通过', rejected: '已驳回', submitted: '已提交'
}
const statusByObject = { complaint: complaintStatuses, reservation: reservationStatuses, user: { active: '正常' } }
const optionLabel = (labels, value) => labels && Object.hasOwn(labels, value) ? labels[value] : undefined
const statusLabel = (value, objectType) => {
  return optionLabel(optionLabel(statusByObject, objectType), value) || optionLabel(statuses, value)
}
const options = {
  decision: { approved: '同意', rejected: '驳回' },
  violation_action: { revoked: '撤销违规', already_revoked: '违规已撤销', unchanged: '保持原状态' },
  outcome: {
    cooperated: '已配合纠正', identity_pending: '待核实身份', unsubstantiated: '未查实',
    verified_refusal: '核实拒不配合', service_verified: '已核实服务问题'
  },
  role: ROLE_LABELS,
  zone: ZONE_LABELS
}
const fields = {
  status: '状态', status_before: '原状态', status_after: '变更后状态',
  name: '名称', building: '楼栋', floor: '楼层', location: '位置', seat_no: '座位编号', zone: '座位区域',
  enabled: '启用', has_power: '有电源', near_window: '靠窗',
  capacity: '容量', seat_count: '座位数', seat_rows: '布局行数', seat_cols: '布局列数', row_no: '座位行', col_no: '座位列',
  decision: '审核决定', violation_action: '违规处理', outcome: '核实结果', role: '角色', rating: '评分',
  affected_count: '受影响数量', cancelled_count: '取消数量', imported_count: '导入账号数',
  reservation_count: '预约数量', attachment_count: '材料数量', duration_seconds: '使用时长（秒）',
  valid_count: '有效违规次数', valid_count_before: '原有效违规次数', valid_count_after: '变更后有效违规次数',
  date: '日期', res_date: '预约日期', start_time: '开始时间', end_time: '结束时间',
  open_time: '开放时间', close_time: '闭馆时间', starts_at: '生效时间', ends_at: '结束时间',
  occurred_at: '发生时间', checkin_at: '签到时间', business_checkin_at: '补签时间', ended_at: '使用结束时间',
  released_at: '解除时间', feedback_deadline: '反馈截止时间'
}
const weekdays = ['一', '二', '三', '四', '五', '六', '日']
const overdueAction = 'complaint.target_overdue'
const complaintReasons = {
  'complaint.accept': '管理员接单处理。',
  'complaint.service_progress': '管理员记录了维修交接或进度。',
  'complaint.verify': '管理员补充了核实记录。'
}

function displayValue(key, value, objectType) {
  if (value == null || value === '') return undefined
  if (key === 'status' || key === 'status_before' || key === 'status_after') return statusLabel(value, objectType)
  if (options[key]) return optionLabel(options[key], value)
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (typeof value === 'number') return String(value)
  if (typeof value !== 'string') return undefined
  if (!key.endsWith('_at') && key !== 'feedback_deadline') return value
  const formatted = formatCampusDateTime(value)
  return formatted === '—' ? undefined : formatted
}

function scheduleRows(rows) {
  const schedule = new Map()
  if (!Array.isArray(rows)) return schedule
  for (const row of rows) {
    if (!Array.isArray(row?.windows)) continue
    const weekday = weekdays[row.weekday - 1]
    const label = row.date || (weekday ? `星期${weekday}` : '')
    if (!label) continue
    const hours = row.windows.filter(window => window?.start && window?.end)
      .map(window => `${window.start}–${window.end}`)
    const summary = row.windows.length === 0 ? '闭馆' : hours.length === row.windows.length ? hours.join('、') : '开放'
    schedule.set(label, summary)
  }
  return schedule
}

function changesFor(detail) {
  const before = detail.before_values || {}
  const after = detail.after_values || {}
  const changes = []

  function add(label, previous, current) {
    if (previous !== current) changes.push({ label, before: previous || '—', after: current || '—' })
  }

  for (const [key, label] of Object.entries(fields)) {
    add(label, displayValue(key, before[key], detail.object_type), displayValue(key, after[key], detail.object_type))
  }
  for (const key of ['weekly', 'exceptions']) {
    const previous = scheduleRows(before[key])
    const current = scheduleRows(after[key])
    for (const label of new Set([...previous.keys(), ...current.keys()])) add(label, previous.get(label), current.get(label))
  }
  return changes
}

export function auditReason(item) {
  if (item.action === overdueAction) return ''
  return optionLabel(complaintReasons, item.action) || item.reason
}

export function auditObjectText(item, objectText) {
  const name = objectText(item.object_type)
  if (!/^\d+$/.test(item.object_id)) return name
  return item.object_type === 'complaint'
    ? `${name} · ${complaintNumber(item.object_id)}`
    : `${name} · #${item.object_id}`
}

export function auditDetailPresentation(detail) {
  if (!detail) return null
  const changes = detail.action === overdueAction ? [] : changesFor(detail)
  const dueAt = detail.action === overdueAction && displayValue('due_at', detail.after_values?.due_at, detail.object_type)
  const target = dueAt
    ? {
        label: ({ acceptance: '受理截止时间', first_feedback: '首次回复截止时间' })[detail.after_values.kind] || '办理截止时间',
        time: dueAt
      }
    : null
  const limited = ['omitted_fields', 'truncated_values', 'redacted_values', 'omitted_items'].some(key => detail.redaction[key] > 0)
  return { changes, target, limited }
}
