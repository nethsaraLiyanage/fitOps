import { useQuery } from "@tanstack/react-query";
import { fetchActivity } from "./activity-api";

export function useActivityQuery(limit = 10) {
  // Polled like today's attendance: scanners and other staff add entries this browser never hears about.
  return useQuery({ queryKey: ["activity", limit], queryFn: () => fetchActivity(limit), refetchInterval: 30_000 });
}
