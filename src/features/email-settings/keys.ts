/** The e-mail settings page is keyed by its token: the token is the only identity there is. */
export const emailSettingsKeys = {
  view: (token: string) => ["email-settings", token] as const,
};
