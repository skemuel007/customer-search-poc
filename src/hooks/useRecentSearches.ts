import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  clearAllRecentSearches,
  getRecentSearches,
  removeRecentSearch,
  saveRecentSearch,
} from "../api/searchApi";
import type { RecentSearch } from "../api/searchApi";

const RECENT_SEARCHES_KEY = ["recent-searches", "customers"] as const;

export function useRecentSearches() {
  const queryClient = useQueryClient();

  function updateCache(updated: RecentSearch[]) {
    queryClient.setQueryData(RECENT_SEARCHES_KEY, updated);
  }

  const recentSearchesQuery = useQuery({
    queryKey: RECENT_SEARCHES_KEY,
    queryFn: getRecentSearches,
  });

  const saveRecentSearchMutation = useMutation({
    mutationFn: (query: string) =>
      saveRecentSearch({ query, searchArea: "customers" }),
    onSuccess: updateCache,
  });

  const removeRecentSearchMutation = useMutation({
    mutationFn: (id: string) => removeRecentSearch(id),
    onSuccess: updateCache,
  });

  const clearAllMutation = useMutation({
    mutationFn: clearAllRecentSearches,
    onSuccess: updateCache,
  });

  return {
    recentSearches: recentSearchesQuery.data ?? [],
    isLoadingRecent: recentSearchesQuery.isLoading,
    recentError: recentSearchesQuery.error,
    saveSearch: saveRecentSearchMutation.mutate,
    removeSearch: removeRecentSearchMutation.mutate,
    clearAll: clearAllMutation.mutate,
  };
}
