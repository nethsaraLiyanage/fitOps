import { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { setGymTimeZone } from "@/lib/gym-time";

/**
 * Loads the gym's timezone before the signed-in app renders, so the first "today" a page computes is already
 * the gym's. If the request fails the app carries on in the browser's zone rather than not rendering at all.
 */
export function GymTimeZoneGate({ children }: { children: ReactNode }) {
  const config = useQuery({
    queryKey: ["config"],
    queryFn: async () => {
      const result = await apiFetch<{ timeZone: string }>("/config");
      setGymTimeZone(result.timeZone);
      return result;
    },
    staleTime: Infinity,
    retry: 1,
  });

  if (config.isPending) return null;
  return <>{children}</>;
}
