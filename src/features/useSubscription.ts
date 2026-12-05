import useSWR from "swr";
import { api } from "@/lib/api";
import type { Preferences, Subscription } from "@/lib/types";

export const useSubscription = () => useSWR<Subscription>("/me/subscription", (p: string) => api<Subscription>(p));

export const usePreferences = () => useSWR<Preferences>("/me/preferences", (p: string) => api<Preferences>(p));
