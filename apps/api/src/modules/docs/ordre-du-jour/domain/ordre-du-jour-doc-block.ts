export type OrdreDuJourBlockFile = {
  edited: boolean;
  editedAt: Date | null;
  editedBy: { id: string; name: string } | null;
  generatedHtml?: string;
  html: string;
  id: bigint;
  kind: 'file';
  nominationFileId: string | null;
  outdated: boolean;
  rapporteurs: readonly string[];
  weight: number;
};
