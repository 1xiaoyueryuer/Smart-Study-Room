import request from './request'

export const getCreditRoster = () => request.get('/admin/credit-roster', { silent: true })
