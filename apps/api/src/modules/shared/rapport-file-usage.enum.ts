export const RapportFileUsageEnum = {
  ATTACHMENT: 'ATTACHMENT',
  EMBEDDED_SCREENSHOT: 'EMBEDDED_SCREENSHOT',
} as const;
export type RapportFileUsageEnum = (typeof RapportFileUsageEnum)[keyof typeof RapportFileUsageEnum];
