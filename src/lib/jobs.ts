import { parseDraft, type Draft } from "./draft-model";
import { JOB_STATUSES, type JobInfo, type JobStatus } from "./job-model";
import { notifyLocalChange } from "./sync/bus";
import { INDEX_KEY, dataKey, loadDraft, parseIndex, removeResume, saveDraft, saveIndex, touchResume, type StorageLike } from "./workspace";
import { recordRemoval } from "./sync/removed";

/**
 * The saved applications: every resume that was made for a job. Straight functions over a storage object (no
 * React), so the Applications page and the tests use the same code. The job details live inside each resume's own
 * saved data, so they are saved, synced and deleted together with it.
 */

export interface JobRow {
  id: string;
  /** the resume's name */
  name: string;
  updatedAt: number;
  job: JobInfo;
  hasResume: boolean;
  versions: number;
}

const readIndex = (s: StorageLike) => {
  try {
    const v = s.getItem(INDEX_KEY);
    return v === null ? null : parseIndex(JSON.parse(v));
  } catch {
    return null;
  }
};

/** Resumes that were made for a job, newest first. */
export function listJobs(s: StorageLike): JobRow[] {
  const index = readIndex(s);
  if (!index) return [];
  const rows: JobRow[] = [];
  for (const item of index.items) {
    const d = loadDraft(s, item.id);
    if (!d?.job) continue;
    rows.push({ id: item.id, name: item.name, updatedAt: item.updatedAt, job: d.job, hasResume: d.resume.experience.length + d.resume.skills.reduce((n, g) => n + g.items.length, 0) > 0, versions: d.versions.length });
  }
  return rows.sort((a, b) => b.updatedAt - a.updatedAt);
}

export const countByStatus = (rows: JobRow[]): Record<JobStatus | "all", number> => {
  const c = { all: rows.length, saved: 0, applied: 0, interview: 0, offer: 0, rejected: 0 };
  for (const r of rows) c[r.job.status]++;
  return c;
};

/** Change a resume's job details (status, note, title, company, link). Marking "applied" stamps the date once. */
export function updateJob(s: StorageLike, id: string, patch: Partial<Pick<JobInfo, "title" | "company" | "url" | "status" | "note">>, now = Date.now()): boolean {
  const index = readIndex(s);
  const d: Draft | null = index?.items.some((i) => i.id === id) ? loadDraft(s, id) : null;
  if (!index || !d?.job) return false;
  const status = patch.status && (JOB_STATUSES as readonly string[]).includes(patch.status) ? patch.status : d.job.status;
  const next = parseDraft({ ...d, job: { ...d.job, ...patch, status, appliedAt: status !== "saved" && d.job.appliedAt === null ? now : d.job.appliedAt } });
  if (!next.job) return false;
  if (!saveDraft(s, id, { ...d, job: next.job })) return false;
  saveIndex(s, touchResume(index, id, now));
  notifyLocalChange();
  return true;
}

/** Make this resume the one the workspace opens. */
export function openJob(s: StorageLike, id: string): boolean {
  const index = readIndex(s);
  if (!index || !index.items.some((i) => i.id === id)) return false;
  return saveIndex(s, { ...index, activeId: id });
}

/** Delete a saved application (and its resume). The last resume in the browser cannot be deleted. */
export function deleteJob(s: StorageLike, id: string): boolean {
  const index = readIndex(s);
  const next = index ? removeResume(index, id) : null;
  if (!next) return false;
  s.removeItem(dataKey(id));
  recordRemoval(s, id); // so another device does not bring it back
  saveIndex(s, next);
  notifyLocalChange();
  return true;
}

/** Stop tracking a resume as a job but keep the resume itself. */
export function clearJob(s: StorageLike, id: string, now = Date.now()): boolean {
  const index = readIndex(s);
  const d = index?.items.some((i) => i.id === id) ? loadDraft(s, id) : null;
  if (!index || !d?.job) return false;
  if (!saveDraft(s, id, { ...d, job: null })) return false;
  saveIndex(s, touchResume(index, id, now));
  notifyLocalChange();
  return true;
}

export interface JobStats {
  tracked: number;
  /** applied or at the interview stage: still going */
  inProgress: number;
  interviews: number;
  offers: number;
  /** share of applications sent (anything past "saved") that reached an interview or an offer, 0 to 100; null when none were sent */
  responseRate: number | null;
}

export function jobStats(rows: JobRow[]): JobStats {
  const c = countByStatus(rows);
  const sent = c.applied + c.interview + c.offer + c.rejected;
  const reached = c.interview + c.offer;
  return { tracked: c.all, inProgress: c.applied + c.interview, interviews: c.interview, offers: c.offer, responseRate: sent > 0 ? Math.round((reached / sent) * 100) : null };
}

export const JOB_SORTS = ["updated", "newest", "company", "stage"] as const;
export type JobSort = (typeof JOB_SORTS)[number];
export const SORT_LABEL: Record<JobSort, string> = { updated: "Recently updated", newest: "Newest saved", company: "Company A to Z", stage: "Furthest along first" };
const STAGE_RANK: Record<JobStatus, number> = { offer: 0, interview: 1, applied: 2, saved: 3, rejected: 4 };

/** Rows matching a search (title, company or note) and a stage, in the chosen order. */
export function arrangeJobs(rows: JobRow[], opts: { query: string; stage: JobStatus | "all"; sort: JobSort }): JobRow[] {
  const q = opts.query.trim().toLowerCase();
  const out = rows.filter((r) => (opts.stage === "all" || r.job.status === opts.stage) && (!q || `${r.job.title} ${r.job.company} ${r.job.note}`.toLowerCase().includes(q)));
  const by: Record<JobSort, (a: JobRow, b: JobRow) => number> = {
    updated: (a, b) => b.updatedAt - a.updatedAt,
    newest: (a, b) => (b.job.createdAt || b.updatedAt) - (a.job.createdAt || a.updatedAt),
    company: (a, b) => (a.job.company || a.job.title).localeCompare(b.job.company || b.job.title),
    stage: (a, b) => STAGE_RANK[a.job.status] - STAGE_RANK[b.job.status] || b.updatedAt - a.updatedAt,
  };
  return [...out].sort(by[opts.sort]);
}

const DAY = 86_400_000;
/** Whole days from a moment to now (never negative). */
export const daysSince = (t: number, now = Date.now()) => Math.max(0, Math.floor((now - t) / DAY));
