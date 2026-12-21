import { useEffect, useState } from 'react'
import axios from 'axios'

export default function ApiStatus() {
  const [status, setStatus] = useState('Checking API…')
  useEffect(() => {
    const controller = new AbortController()
    axios.get('/health', {
      baseURL: import.meta.env.VITE_API_URL || '/api',
      timeout: 5000,
      signal: controller.signal,
    })
      .then(({ data }) => setStatus(data.status === 'ok' ? 'API connected' : 'Unexpected API response'))
      .catch(() => {
        if (!controller.signal.aborted) setStatus('API unavailable. Start the backend and refresh.')
      })
    return () => controller.abort()
  }, [])
  return <p role="status">{status}</p>
}
