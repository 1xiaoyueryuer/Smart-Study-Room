import { computed } from 'vue'

export function useHomeDashboard({
  auth, notifStore,
  pendingCount, checkedInCount, completedCount, totalCount,
  inUseNow, openAvailableSeats, currentUsageText, complaintTodoCount,
  setIntervalFn, clearIntervalFn
}) {
  const unread = computed(() => notifStore.unread)
  let unreadTimer = null
  function refreshUnread() { notifStore.refresh() }
  function startUnread() {
    refreshUnread()
    unreadTimer = setIntervalFn(refreshUnread, 30000)
  }
  function stopUnread() {
    if (unreadTimer !== null) { clearIntervalFn(unreadTimer); unreadTimer = null }
  }

  const shortcuts = computed(() => auth.isAdmin
    ? [
        { title: '热力图统计', desc: '真实使用记录 · 近七日趋势', icon: 'analytics', to: '/analytics' },
        { title: '管理端', desc: '自习室 · 座位 · 用户', icon: 'admin', to: '/admin' },
        { title: '个人中心', desc: '账户资料与联系方式', icon: 'profile', to: '/profile' }
      ]
    : [
        { title: '座位预约', desc: '按楼层分区选座 · 图列表双视图', icon: 'booking', to: '/booking' },
        { title: '我的预约', desc: '扫码签到 · 提前签退 · 使用记录', icon: 'reservations', to: '/mine' },
        { title: '求助与投诉', desc: '预约问题 · 设施报修 · 服务反馈', icon: 'ticket', to: '/complaints' },
        { title: '消息中心', desc: unread.value > 0 ? `${unread.value} 条未读` : '预约与反馈通知', icon: 'notification', to: '/notifications' }
      ])

  // 自习室种类卡片：四个分区（与设计稿一致），入口统一去预约页。
  const zones = [
    { key: 'A', name: 'A区', img: '/images/zone-a.jpg' },
    { key: 'B', name: 'B区', img: '/images/zone-b.jpg' },
    { key: 'C', name: 'C区', img: '/images/zone-c.jpg' },
    { key: 'D', name: 'D区', img: '/images/zone-d.jpg' }
  ]

  function statusText(row) {
    return ({ pending: '待签到', checked_in: '使用中', completed: '已结束' })[row.status] || row.status
  }
  function timeText(row) {
    const start = (row.start_time || '').slice(0, 5)
    const end = (row.end_time || '').slice(0, 5)
    return `${row.res_date} ${start}—${end}`
  }

  const adminHeroActions = [
    { label: '查看统计', to: '/analytics' },
    { label: '管理端', to: '/admin', outline: true }
  ]
  const userHeroActions = [
    { label: '立即预约', to: '/booking' },
    { label: '我的预约', to: '/mine', outline: true }
  ]
  const adminKpis = computed(() => [
    { label: '使用中', value: inUseNow.value ?? '—' },
    { label: '开放可用', value: openAvailableSeats.value ?? '—' },
    { label: '使用比例', value: currentUsageText.value, text: true },
    { label: '投诉待办', value: complaintTodoCount.value ?? '—' }
  ])
  const userKpis = computed(() => [
    { label: '待签到', value: pendingCount.value },
    { label: '使用中', value: checkedInCount.value },
    { label: '已结束', value: completedCount.value },
    { label: '累计预约', value: totalCount.value }
  ])

  return {
    unread, shortcuts, zones, statusText, timeText,
    adminHeroActions, userHeroActions, adminKpis, userKpis,
    refreshUnread, startUnread, stopUnread
  }
}
