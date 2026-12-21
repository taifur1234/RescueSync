import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import {saveDraft} from './guides.js'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 15000,
})

export default function useAccount(role) {
  const [user, setUser] = useState(null)
  const [logoutFailed, setLogoutFailed] = useState(false)
  const restore = useRef(null)
  const [checked, setChecked] = useState(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const retry = () => setAttempt(n => n + 1)

  useEffect(() => {
    const controller = new AbortController()
    restore.current = controller
    const { signal } = controller
    setFailed(false)
    async function restoreSession() {
      try {
        let response
        try {
          response = await api.get(role ? '/auth/dashboard/' + role : '/auth/me', { signal })
        } catch (error) {
          if (error.response?.status === 401) response = { data: { user: null } }
          else if (error.response?.status === 403) response = await api.get('/auth/me', { signal })
          else throw error
        }
        if (!signal.aborted) {
          setUser(response.data.user || null)
          setChecked(role)
        }
      } catch (error) {
        if (signal.aborted) return
        if ([401,403].includes(error.response?.status)) {
          setUser(null)
          setChecked(role)
        } else setFailed(true)
      }
    }
    restoreSession()
    function onAccount(event) {
      if (event.detail==='account') retry()
    }
    window.addEventListener('rescuesync:refresh',onAccount)
    window.addEventListener('online',retry)
    if (role) window.addEventListener('focus', retry)
    return () => {
      controller.abort()
      window.removeEventListener('focus', retry)
      window.removeEventListener('rescuesync:refresh',onAccount)
      window.removeEventListener('online',retry)
    }
  }, [role, attempt])

  async function authenticate(action, payload) {
    restore.current?.abort()
    const { data } = await api.post('/auth/' + action, payload)
    if (!data.user?.id) throw new Error('Unexpected response')
    setLogoutFailed(false)
    setFailed(false)
    setChecked(role)
    setUser(data.user)
  }

  async function saveProfile(fields) {
    try {
      const { data } = await api.post('/auth/profile', { ...fields, accountId: user.id })
      if (!data.user?.id || data.user.id !== user.id) throw new Error('Unexpected account')
      setUser(current => current?.id === data.user.id ? data.user : current)
    } catch (error) {
      if ([401, 403].includes(error.response?.status)) retry()
      throw error
    }
  }

  async function logout() {
    try {
      const result = await api.post('/auth/logout', {})
      if (result.status !== 204) throw new Error('Unexpected response')
        saveDraft('')
      restore.current?.abort()
      setUser(null)
      setChecked(role)
      setFailed(false)
      setLogoutFailed(false)
    } catch {
      setLogoutFailed(true)
    }
  }

  return { user, saveProfile, authenticate, logout, logoutFailed, checking: checked !== role, failed, retry }
}



