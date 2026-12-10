import { apiClient } from './client'

interface AccentColorResponse {
  color: string | null
}

export function fetchAccentColor() {
  return apiClient.get<AccentColorResponse>('/api/ess/preferences/accent-color').then((r) => r.data.color)
}

/** null = back to the default colour. */
export function saveAccentColor(color: string | null) {
  return apiClient.put<AccentColorResponse>('/api/ess/preferences/accent-color', { color }).then((r) => r.data.color)
}
