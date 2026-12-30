export type OrdreDuJourBlockProposition = {
  edited: boolean;
  editedAt: Date | null;
  editedBy: { id: string; name: string } | null;
  generatedHtml?: string;
  html: string;
  id: bigint;
  kind: 'proposition';
  outdated: boolean;
  propositionId: string | null;
  rapporteurs: readonly string[];
  weight: number;
};
