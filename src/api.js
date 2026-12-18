const API_BASE = import.meta.env.VITE_API_URL || '/api'
const ACCESS_TOKEN_KEY = 'sba_access_token'
const REFRESH_TOKEN_KEY = 'sba_refresh_token'
const SESSION_KEY = 'sba_session'

function notifyAuthChanged() {
  window.dispatchEvent(new Event('sba-auth-change'))
}

function cacheSession(user) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(user))
}

function clearAuth() {
  localStorage.removeItem(ACCESS_TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
  localStorage.removeItem(SESSION_KEY)
}

async function readResponse(response) {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

function errorMessage(payload, statusCode) {
  if (typeof payload === 'string') return payload
  if (payload?.detail) return payload.detail
  if (payload && typeof payload === 'object') {
    for (const value of Object.values(payload)) {
      const message = Array.isArray(value) ? value[0] : value
      if (typeof message === 'string') return message
    }
  }
  return `Server so‘rovi bajarilmadi (${statusCode}).`
}

async function refreshAccessToken() {
  const refresh = localStorage.getItem(REFRESH_TOKEN_KEY)
  if (!refresh) return false
  const response = await fetch(`${API_BASE}/auth/token/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ refresh }),
  })
  const data = await readResponse(response)
  if (!response.ok) return false
  if (!data?.access) throw new Error('Token yangilash javobida access token yo‘q.')
  localStorage.setItem(ACCESS_TOKEN_KEY, data.access)
  return true
}

async function request(path, options = {}, retry = true) {
  const headers = { Accept: 'application/json', ...options.headers }
  const access = localStorage.getItem(ACCESS_TOKEN_KEY)
  if (access) headers.Authorization = `Bearer ${access}`

  let body = options.body
  if (body !== undefined && !(body instanceof FormData) && typeof body !== 'string') {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(body)
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    body,
  })

  if (response.status === 401 && retry && localStorage.getItem(REFRESH_TOKEN_KEY)) {
    const refreshed = await refreshAccessToken()
    if (refreshed) return request(path, options, false)
    clearAuth()
    notifyAuthChanged()
  }

  const data = await readResponse(response)
  if (!response.ok) throw new Error(errorMessage(data, response.status))
  return data
}

function acceptLoginResponse(data) {
  localStorage.setItem(ACCESS_TOKEN_KEY, data.access)
  localStorage.setItem(REFRESH_TOKEN_KEY, data.refresh)
  cacheSession(data.user)
  notifyAuthChanged()
  return data.user
}

export function getCachedSession() {
  if (!localStorage.getItem(ACCESS_TOKEN_KEY) && !localStorage.getItem(REFRESH_TOKEN_KEY)) {
    localStorage.removeItem(SESSION_KEY)
    return null
  }
  const value = localStorage.getItem(SESSION_KEY)
  return value ? JSON.parse(value) : null
}

export function logout() {
  clearAuth()
  notifyAuthChanged()
}

export const api = {
  async register(payload) {
    const result = await request('/auth/register/', { method: 'POST', body: payload }, false)
    if (result.access) acceptLoginResponse(result)
    else notifyAuthChanged()
    return result
  },
  async login(payload) {
    const result = await request('/auth/login/', { method: 'POST', body: payload }, false)
    return acceptLoginResponse(result)
  },
  subjects: () => request('/subjects/'),
  createSubject: (name) => request('/subjects/', { method: 'POST', body: { name } }),
  deleteSubject: (id) => request(`/subjects/${encodeURIComponent(id)}/`, { method: 'DELETE' }),
  news: () => request('/news/'),
  createNews: (title) => request('/news/', { method: 'POST', body: { title } }),
  deleteNews: (id) => request(`/news/${id}/`, { method: 'DELETE' }),
  users: (role) => request(`/users/${role ? `?role=${encodeURIComponent(role)}` : ''}`),
  approveTeacher: (id) => request(`/users/${id}/approve/`, { method: 'POST', body: {} }),
  deleteUser: (id) => request(`/users/${id}/`, { method: 'DELETE' }),
  lessons: () => request('/lessons/'),
  createLesson: (payload) => request('/lessons/', { method: 'POST', body: payload }),
  tests: () => request('/tests/'),
  createTest: (payload) => request('/tests/', { method: 'POST', body: payload }),
  submitAttempt: (id, answers) => request(`/tests/${id}/attempt/`, { method: 'POST', body: { answers } }),
  attendance: () => request('/attendance/'),
  createAttendance: (lessonId, status, date) =>
    request('/attendance/', { method: 'POST', body: { lessonId, status, date } }),
  penalties: () => request('/penalties/'),
  updatePenaltyStatus: (id, holat) =>
    request(`/penalties/${id}/status/`, { method: 'PATCH', body: { holat } }),
  dashboard: () => request('/dashboard/'),
}
