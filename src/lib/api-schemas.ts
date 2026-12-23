import { z } from 'zod';
import type { ServiceNode } from './db';

/** Building blocks for request validation. zod drops unknown keys, so a schema is also a whitelist. */
export const text = (max: number) => z.string().trim().max(max);
export const requiredText = (max: number) => text(max).min(1, 'is required');
export const money = z.coerce.number().min(0).max(1_000_000_000);
export const months = z.coerce.number().int().min(1).max(60);

export const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'must look like YYYY-MM-DD')
  .refine((d) => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d), 'is not a real date');

const blankToUndefined = (v: unknown) => (v === '' || v === null ? undefined : v);
/** Forms send an empty string for a date that was not filled in. */
export const optionalDate = z.preprocess(blankToUndefined, dateOnly.optional());
export const optionalEmail = z.union([z.literal(''), z.string().trim().toLowerCase().pipe(z.email().max(254))]).optional();

/** An IP address or host name. It is shown inside an SSH command, so nothing else is allowed. */
export const host = text(253).regex(/^[A-Za-z0-9.:_-]*$/, 'must be an IP address or host name');
export const httpUrl = z.union([z.literal(''), z.url({ protocol: /^https?$/ }).max(500)]);
export const slugify = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export const NODES = ['Mumbai BOM-1', 'Bengaluru BLR-1', 'Delhi DEL-1', 'Hyderabad HYD-1'] as const satisfies readonly ServiceNode['node'][];

/** Access details of a service. Every field is optional so that one can be changed alone. */
export const serviceAccessFields = {
  ip: host.optional(),
  node: requiredText(120).optional(),
  rootUser: text(64).regex(/^[A-Za-z0-9._-]*$/, 'has characters that are not allowed').optional(),
  rootPassword: z.string().max(500).optional(),
  sshPort: z.coerce.number().int().min(1).max(65535).optional(),
  loginInstructions: text(2000).optional(),
  controlPanelUrl: httpUrl.optional(),
  controlPanelUser: text(120).optional(),
  controlPanelPassword: z.string().max(500).optional(),
  hasBackupAddon: z.boolean().optional(),
  backupDetails: text(500).optional(),
  autoRenew: z.boolean().optional(),
};

/** Keys that were actually sent. An explicit undefined would clear the stored field. */
export function defined<T extends Record<string, any>>(values: T): Partial<T> {
  return Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined)) as Partial<T>;
}
