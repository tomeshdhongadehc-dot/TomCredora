"use client";

import type { ReviewState } from "@/lib/review-state";
import type { Resume } from "@/lib/schema";
import { useGeminiKey } from "@/lib/tailor-client";
import { JdStep } from "../builder/JdStep";
import { ReviewStep } from "../builder/ReviewStep";
import { BulletPolish } from "../quick/BulletPolish";
import { Button } from "../ui";

interface Props {
  resume: Resume;
  jd: string;
  setJd: (s: string) => void;
  replaceResume: (r: Resume) => void;
  review: ReviewState | null;
  setReview: (fn: (r: ReviewState | null) => ReviewState | null) => void;
}

const STEPS = ["Paste the job", "Tailor with AI", "Improve any section"];

/**
 * The workspace's "Job & AI" tab as a short path: paste the job, press the button under it, read the result, then
 * reword any section (summary, a job, a project) in your own words.
 */
export function JobAiTab({ resume, jd, setJd, replaceResume, review, setReview }: Props) {
  const { apiKey } = useGeminiKey();
  return (
    <div className="space-y-5">
      <ol aria-label="How this works" className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
        {STEPS.map((s, i) => (
          <li key={s} className="flex items-center gap-1.5">
            <span aria-hidden className="grid size-5 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent">{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      <ReviewStep
        resume={resume}
        jd={jd}
        replaceResume={replaceResume}
        review={review}
        setReview={setReview}
        before={(t) => (
          <JdStep
            jd={jd}
            setJd={setJd}
            action={
              <div className="mt-5 rounded-xl bg-accent-soft/60 p-4">
                <Button className="min-h-11 w-full sm:w-auto" onClick={t.generate} disabled={t.busy || !t.canTailor} aria-busy={t.busy}>
                  {t.busy ? "Tailoring..." : t.tailored ? "Tailor again" : "Tailor with AI"}
                </Button>
                <p className="mt-2 text-xs text-ink-2">
                  {t.canTailor
                    ? "Rewords your resume to fit this job. Nothing is invented: anything new is flagged for you to confirm."
                    : "Paste the job description above (a few lines at least) to turn this on."}
                </p>
                {t.error && <p role="alert" className="mt-3 rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">{t.error}</p>}
                {t.tailored && !t.busy && !t.error && <p role="status" className="mt-3 text-sm text-accent">Done. Check the result below, then improve any section.</p>}
              </div>
            }
          />
        )}
      />
      <BulletPolish resume={resume} jd={jd} apiKey={apiKey} onChange={replaceResume} />
    </div>
  );
}
