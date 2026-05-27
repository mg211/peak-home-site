import { useQuery } from "@tanstack/react-query";
import { api, type AuthUser } from "@/lib/api";

export function useAuth() {
  return useQuery({
    queryKey: ["auth", "user"],
    queryFn: () => api.get<{ user: AuthUser | null }>("/auth/user"),
    retry: false,
    staleTime: 60_000,
  });
}
