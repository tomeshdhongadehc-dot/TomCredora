"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getStorage } from "@/lib/draft";
import { JOB_STATUSES, STATUS_LABEL, jobName, type JobStatus } from "@/lib/job-model";
import { JOB_SORTS, SORT_LABEL, arrangeJobs, clearJob, countByStatus, daysSince, deleteJob, jobStats, listJobs, openJob, updateJob, type JobRow, type JobSort } from "@/lib/jobs";
import { onSynced } from "@/lib/sync/bus";
import { Button, Card } from "../ui";

const TONE: Record<JobStatus, string> = {
  saved: "bg-surface-2 text-ink-2",
  applied: "bg-accent-soft text-accent",
  interview: "bg-warn-soft text-warn",
  offer: "bg-accent text-accent-ink",
  rejected: "bg-surface-2 text-ink-2 line-through decoration-1",
};

/** the next stage, and what moving there is called on the button */
const NEXT: Partial<Record<JobStatus, { to: JobStatus; label: string }>> = {
  saved: { to: "applied", label: "I applied" },
  applied: { to: "interview", label: "Got an interview" },
  interview: { to: "offer", label: "Got an offer" },
};
const EDGE: Record<JobStatus, string> = {
  saved: "border-l-line",
  applied: "border-l-accent",
  interview: "border-l-warn",
  offer: "border-l-accent",
  rejected: "border-l-bad",
};
const PIPELINE = ["saved", "applied", "interview", "offer"] as const;
const ago = (days: number) => (days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`);

const when = (t: number) => (t > 0 ? new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");

/**
 * Every resume made for a job, with where each application stands. It reads the same saved data as the rest of the
 * app (and so syncs with the account) and changes only the job details, never the resume.
 */
export function JobsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<JobRow[] | null>(null);
  const [filter, setFilter] = useState<JobStatus | "all">("all");
  const [confirming, setConfirming] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<JobSort>("updated");

  const reload = useCallback(() => setRows(listJobs(getStorage())), []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of storage after mount (it is not available on the server)
    reload();
    const off = onSynced(reload);
    window.addEventListener("storage", reload);
    return () => {
      off();
      window.removeEventListener("storage", reload);
    };
  }, [reload]);

  const counts = useMemo(() => countByStatus(rows ?? []), [rows]);
  const stats = useMemo(() => jobStats(rows ?? []), [rows]);
  const shown = useMemo(() => arrangeJobs(rows ?? [], { query, stage: filter, sort }), [rows, query, filter, sort]);

  const change = (id: string, patch: Parameters<typeof updateJob>[2]) => {
    updateJob(getStorage(), id, patch);
    reload();
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 px-4 py-6 sm:py-8">

      <main id="main" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-3xl">Your applications</h1>
            <p className="mt-1 text-ink-2">Every resume you make for a job is kept here, so you can see where each one stands and open the exact resume you sent.</p>
          </div>
          {rows !== null && rows.length > 0 && (
            <Link href="/quick" className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink shadow-sm hover:brightness-110 sm:w-auto">New application</Link>
          )}
        </div>

        {rows === null ? (
          <div role="status" aria-label="Loading" className="h-40 animate-pulse rounded-2xl bg-surface-2" />
        ) : rows.length === 0 ? (
          <Card>
            <h2 className="font-display text-xl">Nothing here yet</h2>
            <p className="mt-2 text-sm text-ink-2">When you make a resume for a job in Quick resume, it is saved here. Then you can mark it Applied, Interview or Offer, and add notes.</p>
            <ol aria-label="How it works" className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              {[["Paste a job", "Add the job description in Quick resume."], ["Make the resume", "The AI tailors it, and the job is saved here."], ["Track it", "Move it from Applied to Interview to Offer."]].map(([t, d], i) => (
                <li key={t} className="rounded-xl bg-surface-2 p-3">
                  <span aria-hidden className="mb-2 grid size-6 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent">{i + 1}</span>
                  <p className="font-medium">{t}</p>
                  <p className="text-ink-2">{d}</p>
                </li>
              ))}
            </ol>
            <Link href="/quick" className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink shadow-sm hover:brightness-110 sm:w-auto">Make a resume for a job</Link>
          </Card>
        ) : (
          <>
            <dl aria-label="Summary" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([["Tracked", String(stats.tracked)], ["In progress", String(stats.inProgress)], ["Interviews", String(stats.interviews)], ["Offers", String(stats.offers)]] as const).map(([k, v]) => (
                <div key={k} className="rounded-xl border border-line bg-surface p-3">
                  <dt className="text-xs text-ink-2">{k}</dt>
                  <dd className="font-display text-2xl tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            {stats.responseRate !== null && <p className="text-sm text-ink-2">{stats.responseRate}% of the applications you sent have reached an interview or an offer.</p>}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <label htmlFor="job-search" className="mb-1 block text-sm font-medium">Search</label>
                <input id="job-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Job title, company or note" className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 py-2 text-base sm:min-h-0 sm:text-sm" />
              </div>
              <div>
                <label htmlFor="job-sort" className="mb-1 block text-sm font-medium">Sort by</label>
                <select id="job-sort" value={sort} onChange={(e) => setSort(e.target.value as JobSort)} className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 py-2 text-base sm:min-h-0 sm:w-auto sm:text-sm">
                  {JOB_SORTS.map((o) => <option key={o} value={o}>{SORT_LABEL[o]}</option>)}
                </select>
              </div>
            </div>

            <div role="group" aria-label="Show applications by stage" className="flex flex-wrap gap-2">
              {(["all", ...JOB_STATUSES] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={filter === s}
                  onClick={() => setFilter(s)}
                  className={`min-h-11 rounded-full border px-4 text-sm font-medium transition sm:min-h-9 sm:px-3 ${filter === s ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface text-ink-2 hover:bg-surface-2"}`}
                >
                  {s === "all" ? "All" : STATUS_LABEL[s]} <span className="tabular-nums">{counts[s]}</span>
                </button>
              ))}
            </div>

            {message && <p role="status" className="rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">{message}</p>}

            {shown.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line p-4 text-sm text-ink-2">
                <p>{query.trim() ? `Nothing matches "${query.trim()}".` : "No applications at this stage."}</p>
                <Button variant="ghost" className="mt-3 min-h-11 sm:min-h-9" onClick={() => { setQuery(""); setFilter("all"); }}>Show all applications</Button>
              </div>
            ) : (
              <ul className="space-y-3" aria-label="Applications">
                {shown.map((r) => (
                  <li key={r.id}>
                    <Card className={`space-y-3 border-l-4 ${EDGE[r.job.status]}`}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="break-words font-display text-xl">{r.job.title || "Untitled job"}</h2>
                          <p className="break-words text-sm text-ink-2">{[r.job.company, `Saved ${when(r.job.createdAt || r.updatedAt)}`, r.job.appliedAt ? `Applied ${when(r.job.appliedAt)} (${ago(daysSince(r.job.appliedAt))})` : ""].filter(Boolean).join(" · ")}</p>
                        </div>
                        <span className={`rounded-full px-3 py-1 text-xs font-medium ${TONE[r.job.status]}`}>{STATUS_LABEL[r.job.status]}</span>
                      </div>

                      {r.job.status === "rejected" ? (
                        <p className="text-sm text-ink-2">Closed. Keep the notes for next time, or move it back if it reopens.</p>
                      ) : (
                        <div role="img" aria-label={`Progress: ${STATUS_LABEL[r.job.status]}, step ${PIPELINE.indexOf(r.job.status as (typeof PIPELINE)[number]) + 1} of ${PIPELINE.length}`} className="flex w-full min-w-0 items-center gap-1.5 text-xs">
                          {PIPELINE.map((st, i) => {
                            const at = PIPELINE.indexOf(r.job.status as (typeof PIPELINE)[number]);
                            return (
                              <span key={st} className="flex min-w-0 flex-1 items-center gap-1.5">
                                <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${i <= at ? "bg-accent" : "bg-line"}`} />
                                <span className={`truncate ${i === at ? "font-medium text-ink" : "text-ink-2"}`}>{STATUS_LABEL[st]}</span>
                                {i < PIPELINE.length - 1 && <span aria-hidden className={`h-0.5 flex-1 ${i < at ? "bg-accent" : "bg-line"}`} />}
                              </span>
                            );
                          })}
                        </div>
                      )}
                      {r.job.status === "applied" && r.job.appliedAt && daysSince(r.job.appliedAt) >= 7 && (
                        <p className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn" role="note">
                          Applied {ago(daysSince(r.job.appliedAt))} with no update. A short, polite follow-up often gets a reply.
                        </p>
                      )}

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <label htmlFor={`st-${r.id}`} className="block text-sm font-medium">Stage</label>
                          <select
                            id={`st-${r.id}`}
                            value={r.job.status}
                            onChange={(e) => change(r.id, { status: e.target.value as JobStatus })}
                            className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 py-2 text-base sm:min-h-0 sm:text-sm"
                          >
                            {JOB_STATUSES.map((s) => (
                              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor={`nt-${r.id}`} className="block text-sm font-medium">Notes</label>
                          <textarea
                            id={`nt-${r.id}`}
                            defaultValue={r.job.note}
                            maxLength={500}
                            rows={2}
                            placeholder="Who to call, when to follow up…"
                            onBlur={(e) => e.target.value !== r.job.note && change(r.id, { note: e.target.value })}
                            className="w-full resize-y rounded-lg border border-line bg-surface px-3 py-2 text-base sm:text-sm"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                        <Button
                          className="min-h-11 w-full sm:w-auto"
                          onClick={() => {
                            if (openJob(getStorage(), r.id)) router.push("/studio");
                          }}
                        >
                          Open this resume
                        </Button>
                        {NEXT[r.job.status] && (
                          <Button variant="ghost" className="min-h-11 w-full sm:w-auto" onClick={() => change(r.id, { status: NEXT[r.job.status]!.to })}>
                            {NEXT[r.job.status]!.label}
                          </Button>
                        )}
                        {r.job.status !== "rejected" && r.job.status !== "offer" && (
                          <Button variant="quiet" className="min-h-11 w-full sm:w-auto" aria-label={`Mark ${jobName(r.job)} as rejected`} onClick={() => change(r.id, { status: "rejected" })}>
                            Rejected
                          </Button>
                        )}
                        {r.job.url && (
                          <a href={r.job.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-medium hover:bg-surface-2 sm:w-auto">
                            Job posting<span className="sr-only"> (opens in a new tab)</span>
                          </a>
                        )}
                        <Button
                          variant="ghost"
                          className="min-h-11 w-full sm:w-auto"
                          aria-label={`Stop tracking ${jobName(r.job)} and keep the resume`}
                          onClick={() => {
                            clearJob(getStorage(), r.id);
                            setMessage("Removed from your applications. The resume is still in your workspace.");
                            reload();
                          }}
                        >
                          Stop tracking
                        </Button>
                        {confirming === r.id ? (
                          <div className="flex flex-col gap-2 sm:flex-row" role="group" aria-label={`Delete ${jobName(r.job)}?`}>
                            <Button
                              variant="ghost"
                              className="min-h-11 w-full border-bad text-bad sm:w-auto"
                              onClick={() => {
                                const ok = deleteJob(getStorage(), r.id);
                                setConfirming(null);
                                setMessage(ok ? "Deleted." : "That is your only resume, so it cannot be deleted. Use Stop tracking instead.");
                                reload();
                              }}
                            >
                              Yes, delete the resume
                            </Button>
                            <Button variant="ghost" className="min-h-11 w-full sm:w-auto" onClick={() => setConfirming(null)}>Keep it</Button>
                          </div>
                        ) : (
                          <Button variant="quiet" className="min-h-11 w-full text-bad sm:w-auto" aria-label={`Delete ${jobName(r.job)}`} onClick={() => setConfirming(r.id)}>Delete</Button>
                        )}
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>
    </div>
  );
}
