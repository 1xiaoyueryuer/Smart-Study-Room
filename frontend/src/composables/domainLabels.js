export const ROLE_LABELS = Object.freeze({ student: '学生', staff: '教职工', admin: '管理员' })
export const ZONE_LABELS = Object.freeze({ quiet: '静音区', regular: '普通区', discussion: '研讨区', computer: '机房区' })

export function roleLabel(role, fallback = role) {
  return ROLE_LABELS[role] || role || fallback
}
