type Holder = { id: string; name: string };

/** the LOLFI address of a magistrat once and then the addresses an administrator attached */
export function magistratEmailsOf<Attached extends { email: string }>(props: {
  attached: readonly Attached[];
  professional: { email: string; heldBy: Holder | null } | null;
}): (({ source: 'FONDATION' } & Attached) | { attachedTo: Holder | null; email: string; source: 'LOLFI' })[] {
  const attached = props.attached.map((email) => ({ ...email, source: 'FONDATION' as const }));
  const professional = props.professional;
  if (!professional || props.attached.some(({ email }) => email === professional.email)) return attached;

  return [{ attachedTo: professional.heldBy, email: professional.email, source: 'LOLFI' }, ...attached];
}
