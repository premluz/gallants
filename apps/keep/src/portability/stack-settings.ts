/** What an operator gives a stack host of the drills: the settings of up.sh. */
export type StackSettings = {
  root: string;
  recipient: string;
  identityFile: string;
  /** When the stack's daily backup runs, as HH:MM in UTC; the stack's default if absent. */
  backupAt?: string;
  /** The off-site bucket's BACKUP_S3_* settings, when the host has one (REQ-056). */
  offsite?: Readonly<Record<string, string>>;
};
