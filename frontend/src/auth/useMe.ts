// The signed-in person's name and email, as the backend knows them (C15).
import { useQuery } from '@tanstack/react-query'
import { api, type Me } from '../lib/api'

export function useMe() {
  return useQuery({ queryKey: ['me'], queryFn: () => api.get<Me>('/me'), staleTime: Infinity })
}
