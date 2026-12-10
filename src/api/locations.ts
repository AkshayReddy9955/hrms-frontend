import { apiClient } from './client'

export interface LocationOption {
  id: number
  name: string
  code: string
  city: string | null
  state: string | null
  country: string | null
}

// Backs the location pickers on the Holidays and Devices admin screens.
export function listLocations() {
  return apiClient.get<LocationOption[]>('/api/admin/locations').then((r) => r.data)
}
