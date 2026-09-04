import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { ConfigOficina } from '@/types/database'

export function useConfigOficina(enabled = true) {
  return useQuery({
    queryKey: ['config_oficina'],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('config_oficina')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle()

      if (error) throw error
      return data as ConfigOficina | null
    },
  })
}
