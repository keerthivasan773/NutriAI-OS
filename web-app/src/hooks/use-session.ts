'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { nutriApi } from '@/lib/api/client';

export const SESSION_QUERY_KEY = ['auth', 'session'] as const;

export function useSession() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: () => nutriApi.getSession(),
    staleTime: 60_000,
  });

  const invalidateSession = async () => {
    await queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
  };

  return {
    authenticated: query.data?.authenticated ?? false,
    user: query.data?.user ?? null,
    isLoading: query.isLoading,
    refetch: query.refetch,
    invalidateSession,
  };
}
