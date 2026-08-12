import { useQuery, type UseQueryOptions } from "@tanstack/react-query";
import type { PostgrestError } from "@supabase/supabase-js";

type SupabaseResult<T> = { data: T | null; error: PostgrestError | null };

export function useSupabaseQuery<T>(
  key: readonly unknown[],
  queryFn: () => PromiseLike<SupabaseResult<T>>,
  options?: Omit<UseQueryOptions<T, Error, T, readonly unknown[]>, "queryKey" | "queryFn">,
) {
  return useQuery<T, Error, T, readonly unknown[]>({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await queryFn();
      if (error) throw new Error(error.message);
      return data as T;
    },
    ...options,
  });
}
