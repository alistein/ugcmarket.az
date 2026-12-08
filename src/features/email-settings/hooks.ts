"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { EmailSettingsInput, EmailSettingsView } from "@/schemas";
import { emailSettingsKeys } from "./keys";

/** Whose settings these are (masked e-mail) and the settings, by the link's token. No sign-in. */
export function useEmailSettings(token: string) {
  return useQuery({
    queryKey: emailSettingsKeys.view(token),
    queryFn: () => api<EmailSettingsView>(`/email-settings/${token}`),
    retry: false,
  });
}

/** Saves at once; a failed save reloads what the server has. */
export function useUpdateEmailSettings(token: string) {
  const qc = useQueryClient();
  const key = emailSettingsKeys.view(token);
  return useMutation({
    mutationFn: (input: EmailSettingsInput) =>
      api<EmailSettingsView["prefs"]>(`/email-settings/${token}`, { method: "PATCH", json: input }),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: key });
      qc.setQueryData<EmailSettingsView>(key, (v) =>
        v ? ({ ...v, prefs: { ...v.prefs, ...input } } as EmailSettingsView) : v,
      );
    },
    onError: () => qc.invalidateQueries({ queryKey: key }),
    onSuccess: (prefs) =>
      qc.setQueryData<EmailSettingsView>(key, (v) => (v ? ({ ...v, prefs } as EmailSettingsView) : v)),
  });
}

/** "Yeni link": a new token. The caller moves to the new link; the old one is gone for good. */
export function useRotateEmailToken(token: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<{ token: string }>(`/email-settings/${token}/rotate`, { method: "POST" }),
    onSuccess: () => qc.removeQueries({ queryKey: emailSettingsKeys.view(token) }),
  });
}
