"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { cleanResume, validateResume } from "@/lib/clean";
import { useDraft } from "@/lib/draft";
import { hasContent } from "@/lib/draft-model";
import { MAX_VERSIONS, STATUS_LABEL, guessJobTitle, jdFingerprint, jobName } from "@/lib/job-model";
import { PAPER_CSS } from "@/lib/paper-css";
import { completeness, profileFromResume, profileHasContent } from "@/lib/profile";
import { LIMITS } from "@/lib/schema";
import { SAMPLE_RESUME } from "@/lib/sample";
import { addSkill, alignSkillsToJd, removeSkill } from "@/lib/skill-gap";
import { useGeminiKey, useTailor } from "@/lib/tailor-client";
import { PRESETS, presetById } from "@/lib/templates";
import { pendingConfirmations } from "@/lib/review-state";
import { useProfile } from "@/lib/use-profile";
import { PageMarks } from "../PageMarks";
import { ResumePaper } from "../ResumePaper";
import { Button, Card, Field, Input, Textarea } from "../ui";
import { SaveNudge } from "../account/SaveNudge";
import { JobLink } from "./JobLink";
import { SkillGapPanel } from "./SkillGapPanel";
import { Stepper } from "../Stepper";
import { TemplatePicker } from "./TemplatePicker";

const skeleton = () => <div role="status" className="h-32 animate-pulse rounded-2xl bg-surface-2" aria-label="Loading" />;
const DesignStep = dynamic(() => import("../builder/DesignStep").then((m) => m.DesignStep), { loading: skeleton });
const PageFit = dynamic(() => import("./PageFit").then((m) => m.PageFit));
const BulletPolish = dynamic(() => import("./BulletPolish").then((m) => m.BulletPolish), { loading: skeleton });
const CoverLetter = dynamic(() => import("./CoverLetter").then((m) => m.CoverLetter), { loading: skeleton });
const ImportResume = dynamic(() => import("../profile/ImportResume").then((m) => m.ImportResume), { loading: skeleton });
const ReviewStep = dynamic(() => import("../builder/ReviewStep").then((m) => m.ReviewStep), { loading: skeleton });

const STEPS = [
  { id: "profile", label: "Details" },
  { id: "job", label: "Job" },
  { id: "create", label: "Create" },
  { id: "check", label: "Check" },
  { id: "edit", label: "Edit" },
  { id: "download", label: "Download" },
] as const;
type StepId = (typeof STEPS)[number]["id"];
/** These need a resume to have been made. */
const RESULT_STEPS: readonly StepId[] = ["check", "edit", "download"];
/** Each step has its own address (/quick?step=job), so the browser's Back and Forward buttons move between steps. */
const stepFromUrl = (): StepId | null => {
  const v = new URLSearchParams(window.location.search).get("step");
  return STEPS.find((s) => s.id === v)?.id ?? null;
};

const templateOptions = (inPresets: boolean) => (
  <>
    {!inPresets && <option value="custom">My template (current)</option>}
    {PRESETS.map((p) => (
      <option key={p.id} value={p.id}>{p.name} · {p.tags.join(", ")}</option>
    ))}
  </>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <Card>
    <h2 className="font-display text-xl">{title}</h2>
    <div className="mt-4">{children}</div>
  </Card>
);

/** One step's content. It is built the first time it is opened and then kept, so nothing typed or suggested is lost. */
const Panel = ({ show, mounted, children }: { show: boolean; mounted: boolean; children: React.ReactNode }) =>
  mounted ? <div className={show ? "rise space-y-5" : "hidden"}>{children}</div> : null;

/** Back on the left, the next step on the right (on a phone the next step comes first). */
const StepNav = ({ back, next, note }: { back?: () => void; next?: { label: string; go: () => void }; note?: string | null }) => (
  <div>
    {note && <p role="alert" className="mb-3 rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">{note}</p>}
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
      {back && <Button variant="ghost" className="min-h-11 w-full sm:w-auto" onClick={back}>Back</Button>}
      {next && <Button className="min-h-11 w-full sm:ml-auto sm:w-auto" onClick={next.go}>{next.label}</Button>}
    </div>
  </div>
);

/**
 * From your saved profile to a finished resume, one step at a time: the profile (kept on its own page and never
 * rewritten here), the job description, then a template and a confirmation of what is sent; then the result is
 * checked, edited and downloaded. The tailored result is saved into the active resume, so the workspace can
 * fine-tune it.
 */
export function QuickResume() {
  const { draft, ready, setJd, replaceResume, setTemplate, setReview, setJob, setVersions, setLetter, workspace } = useDraft();
  const { profile, ready: profileReady, update: updateProfile } = useProfile();
  const [confirmedFor, setConfirmedFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState(false);
  const [jobTitle, setJobTitle] = useState("");
  const [jobCompany, setJobCompany] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [took, setTook] = useState<number | null>(null);
  const { apiKey, saveKey } = useGeminiKey();
  const tailor = useTailor(apiKey);
  const [step, setStep] = useState<StepId | null>(null);
  const [opened, setOpened] = useState<ReadonlySet<StepId>>(new Set());
  const [view, setView] = useState<"step" | "resume">("step"); // small screens show one of the two
  const [gate, setGate] = useState<string | null>(null);
  const [jobError, setJobError] = useState<string | null>(null);
  const firstStep = useRef<StepId>("profile");
  const moved = useRef(false);
  const panelRef = useRef<HTMLDivElement>(null);

  // The details that are sent come from the PROFILE; the active resume only receives the result.
  const cleaned = useMemo(() => cleanResume(profile.resume), [profile.resume]);
  // Not deferred: a deferred print copy can lag one edit behind (see Studio).
  const printable = useMemo(() => cleanResume(draft.resume), [draft.resume]);
  const present = profileHasContent(profile);
  const strength = useMemo(() => completeness(profile), [profile]);
  const validation = useMemo(() => validateResume(profile.resume), [profile.resume]);
  // The confirmation belongs to these exact details: change one and it must be given again.
  const fingerprint = useMemo(() => JSON.stringify(cleaned), [cleaned]);
  const confirmed = confirmedFor === fingerprint;
  const jdOk = draft.jd.trim().length >= 40;
  const ready2go = present && validation.ok && jdOk && confirmed && !busy;
  const skillCount = cleaned.skills.reduce((n, g) => n + g.items.length, 0);

  // a running clock while the AI works, so a ten-second wait does not feel like a hang
  useEffect(() => {
    if (!busy) return;
    const t0 = Date.now();
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - t0) / 1000)), 500);
    return () => clearInterval(id);
  }, [busy]);

  // Where to begin: the step in the address, otherwise the first one that still has something to do.
  const loaded = ready && profileReady;
  const initial: StepId = draft.review ? "check" : present ? "job" : "profile";
  useEffect(() => {
    if (!loaded || step !== null) return;
    firstStep.current = initial;
    const start = stepFromUrl() ?? initial;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time choice of step, once the saved data is read
    setStep(start);
    setOpened(new Set([start]));
  }, [loaded, step, initial]);
  // Back / Forward between steps of this page.
  useEffect(() => {
    const onPop = () => {
      const to = stepFromUrl() ?? firstStep.current;
      moved.current = true;
      setStep(to);
      setOpened((o) => new Set(o).add(to));
      setView("step");
      setGate(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  // A step with nothing to show yet (an old link, or Back after starting another job) shows the job step instead.
  const shown: StepId = step === null ? initial : RESULT_STEPS.includes(step) && !draft.review ? "job" : step;
  const at = STEPS.findIndex((s) => s.id === shown);
  // After a move, start the new step from the top and put keyboard and screen reader focus on it.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    window.scrollTo({ top: 0 });
    panelRef.current?.focus({ preventScroll: true });
  }, [shown]);

  function goTo(to: StepId) {
    setGate(null);
    setJobError(null);
    setView("step");
    if (to === shown) return;
    moved.current = true;
    setStep(to);
    setOpened((o) => new Set(o).add(shown).add(to));
    const params = new URLSearchParams(window.location.search);
    params.set("step", to);
    window.history.pushState(null, "", `${window.location.pathname}?${params}`);
  }

  async function create() {
    setError(null);
    setTook(null);
    setSeconds(0);
    setBusy(true);
    const t0 = Date.now();
    const r = await tailor(profile.resume, draft.jd);
    setBusy(false);
    if (!r.ok) return setError(r.message);
    // Skills the user has that the job wants go first, in the job's wording; nothing they lack is added.
    const jd = draft.jd;
    const aligned = alignSkillsToJd(r.resume, jd);
    const title = (jobTitle.trim() || guessJobTitle(jd)).slice(0, 100);
    const company = jobCompany.trim().slice(0, 100);
    const fp = jdFingerprint(jd);
    const earlier = draft.job !== null || draft.review !== null;
    const sameJob = draft.job !== null && draft.job.fp === fp;
    const before = { resume: draft.resume, job: draft.job, template: draft.template };
    if (earlier && !sameJob) {
      // A different job: keep the earlier resume and make this one its own.
      if (!workspace.create(jobName({ title, company }), "profile")) {
        setError("You have 20 saved resumes, which is the limit. Open Applications and delete one you no longer need.");
        return;
      }
      setJd(jd);
      setTemplate(before.template);
    } else if (!earlier && /^(?:untitled resume|my resume)/i.test(workspace.activeName) && (title || company)) {
      workspace.rename(workspace.activeId, jobName({ title, company }));
    }
    replaceResume(aligned);
    setReview(() => r.review);
    // Made again for the same job: the earlier version stays available.
    if (sameJob) setVersions((v) => [{ at: Date.now(), label: "Earlier version", resume: before.resume }, ...v].slice(0, MAX_VERSIONS));
    setJob((prev) => {
      const keep = sameJob && prev ? prev : null;
      return { title, company, url: jobUrl, status: keep?.status ?? "saved", note: keep?.note ?? "", createdAt: keep?.createdAt ?? Date.now(), appliedAt: keep?.appliedAt ?? null, fp };
    });
    setTook(Math.round((Date.now() - t0) / 1000));
    goTo("check");
  }

  if (!loaded || step === null) return <div role="status" className="mx-auto mt-20 h-96 max-w-3xl animate-pulse rounded-2xl bg-surface-2" aria-label="Loading" />;

  const facts = [
    ["Name", cleaned.contact.fullName],
    ["Email", cleaned.contact.email],
    ["Roles", `${cleaned.experience.length}`],
    ["Education", `${cleaned.education.length}`],
    ["Skills", `${skillCount}`],
    ["Projects", `${cleaned.projects.length}`],
  ] as const;
  const inPresets = PRESETS.some((p) => p.id === draft.template.id);
  const why = !present ? "Add your details first." : !validation.ok ? "Finish your details first (a name and a valid email)." : !jdOk ? "Paste the job description (at least a few lines)." : !confirmed ? "Confirm your details to continue." : "";
  const canAdopt = !present && hasContent(draft.resume);
  const bulletAt = (roleId: string, position: number) => draft.resume.experience.find((e) => e.id === roleId)?.bullets[position];
  const toConfirm = pendingConfirmations(draft.review, bulletAt).length;
  const profileOk = present && validation.ok;
  const inResult = RESULT_STEPS.includes(shown);
  const otherJob = !!draft.job && jdFingerprint(draft.jd) !== draft.job.fp;
  const mounted = (id: StepId) => shown === id || opened.has(id);
  const items = STEPS.map((s, i) => ({
    ...s,
    disabled: RESULT_STEPS.includes(s.id) && !draft.review,
    done: s.id === "profile" ? profileOk : s.id === "job" ? jdOk : s.id === "create" ? !!draft.review : !!draft.review && at > i,
    attention: s.id === "check" ? toConfirm : 0,
  }));
  const otherJobNote = (
    <p role="status" className="rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">
      This is a different job from the resume you made earlier. When you press Create it is saved as a new resume, so the earlier one stays.
    </p>
  );

  return (
    <>
      <style>{PAPER_CSS}</style>
      {/* keeps whatever is scrolled to or focused clear of the sticky steps */}
      <style>{"html{scroll-padding-top:9rem}@media(min-width:64rem){html{scroll-padding-top:11.5rem}}"}</style>
      <div className={`screen-only mx-auto w-full space-y-5 px-4 py-6 sm:py-8 ${inResult ? "max-w-6xl" : "max-w-3xl"}`}>
        <main id="main" className="space-y-5">

        <div>
          <h1 className="font-display text-2xl sm:text-3xl">A tailored resume in under a minute</h1>
          {shown === "profile" && <p className="mt-1 text-ink-2">Your details are filled once. Paste a job, confirm, and get a one-page, ATS-friendly resume.</p>}
        </div>

        <Stepper items={items} current={shown} onSelect={goTo}>
          {inResult && (
            <div className="mt-2 grid grid-cols-2 rounded-lg bg-surface-2 p-1 text-sm lg:hidden" role="group" aria-label="What to show">
              {([["step", "This step"], ["resume", "See resume"]] as const).map(([v, t]) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`min-h-11 rounded-md transition ${view === v ? "bg-surface font-medium shadow-sm" : "text-ink-2"}`}>
                  {t}
                </button>
              ))}
            </div>
          )}
        </Stepper>

        <div ref={panelRef} tabIndex={-1} role="group" aria-label={`Step ${at + 1} of ${STEPS.length}: ${STEPS[at].label}`} style={{ outline: "none" }}>
        {/* 1 ---- profile */}
        <Panel show={shown === "profile"} mounted={mounted("profile")}>
        <Section title="Your details">
          {!present ? (
            <div className="space-y-3">
              <p className="text-sm text-ink-2">No details yet. It takes a couple of minutes, mostly tapping, and you do it once.</p>
              <div className="flex flex-wrap gap-2">
                <Link href="/profile" className="inline-flex items-center rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink shadow-sm hover:brightness-110">Add my details</Link>
                <Button variant="ghost" aria-expanded={importing} onClick={() => setImporting((v) => !v)}>Import my resume</Button>
                <Button variant="ghost" onClick={() => updateProfile(() => profileFromResume(SAMPLE_RESUME, "software"))}>Load example details</Button>
                {canAdopt && <Button variant="ghost" onClick={() => updateProfile(() => profileFromResume(draft.resume))}>Use my current resume&apos;s details</Button>}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm" aria-label="Details summary">
                <strong>{cleaned.contact.fullName || "Unnamed"}</strong>
                <span className="text-ink-2"> · {cleaned.experience.length} role{cleaned.experience.length === 1 ? "" : "s"} · {cleaned.education.length} education · {skillCount} skills · details {strength.pct}% complete</span>
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" className="px-3 py-1.5 text-xs" aria-expanded={importing} onClick={() => setImporting((v) => !v)}>Import a resume</Button>
                <Link href="/profile" className="inline-flex items-center rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium hover:bg-surface-2">Edit my details</Link>
              </div>
            </div>
          )}
          {imported && !importing && (
            <p role="status" className="mt-3 rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">
              Imported. Check the details in <Link href="/profile" className="underline">your details</Link>, then add the job below.
            </p>
          )}
          {importing && (
            <div className="mt-4 border-t border-line pt-4">
              <ImportResume
                replacing={present}
                onUse={(resume) => updateProfile((p) => profileFromResume(resume, p.focus))}
                onDone={() => {
                  setImporting(false);
                  setImported(true);
                }}
              />
            </div>
          )}
        </Section>
        <StepNav note={gate} next={{ label: "Next: Job", go: () => (profileOk ? goTo("job") : setGate(!present ? "Add your details first, or import your resume." : "Finish your details first (a name and a valid email).")) }} />
        </Panel>

        {/* 2 ---- job */}
        <Panel show={shown === "job"} mounted={mounted("job")}>
        <Section title="Job description">
          <JobLink
            onFound={(j) => {
              setJd(j.text.slice(0, LIMITS.jd));
              setJobTitle(j.title ? j.title.slice(0, 100) : guessJobTitle(j.text));
              if (j.company) setJobCompany(j.company);
              setJobUrl(j.url);
            }}
          />
          <div className="mt-4" />
          <Field label="Paste the job description" htmlFor="quick-jd" hint={`${draft.jd.length.toLocaleString()} / ${LIMITS.jd.toLocaleString()} characters`}>
            <Textarea id="quick-jd" rows={8} value={draft.jd} maxLength={LIMITS.jd} onChange={(e) => setJd(e.target.value)} placeholder="About the role, responsibilities, requirements..." />
          </Field>
          {otherJob && shown === "job" && <div className="mt-3">{otherJobNote}</div>}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Job title (optional)" htmlFor="quick-job-title" hint="Names the saved resume.">
              <Input id="quick-job-title" value={jobTitle} maxLength={100} onChange={(e) => setJobTitle(e.target.value)} placeholder={guessJobTitle(draft.jd) || "Senior Frontend Engineer"} className="min-h-11 text-base sm:min-h-0 sm:text-sm" />
            </Field>
            <Field label="Company (optional)" htmlFor="quick-job-company" hint="Used in file names and the cover letter.">
              <Input id="quick-job-company" value={jobCompany} maxLength={100} onChange={(e) => setJobCompany(e.target.value)} placeholder="Acme Corp" className="min-h-11 text-base sm:min-h-0 sm:text-sm" />
            </Field>
          </div>
          <SkillGapPanel
            jd={draft.jd}
            resume={profile.resume}
            onAdd={(s) => updateProfile((p) => ({ ...p, resume: addSkill(p.resume, s) }))}
            onRemove={(s) => updateProfile((p) => ({ ...p, resume: removeSkill(p.resume, s) }))}
          />
        </Section>
        <StepNav back={() => goTo("profile")} note={gate} next={{ label: "Next: Create", go: () => (jdOk ? goTo("create") : setGate("Add the job description first (at least a few lines).")) }} />
        </Panel>

        {/* 3 ---- template, confirm, create */}
        <Panel show={shown === "create"} mounted={mounted("create")}>
        <Section title="Template">
          <p className="mb-3 text-sm text-ink-2">Optional. Pick the look you like; Classic is used if you do not. You can change it after.</p>
          <TemplatePicker resume={present ? cleaned : SAMPLE_RESUME} config={draft.template} onPick={setTemplate} />
        </Section>
        <Section title="Confirm and create">
          {otherJob && shown === "create" && <div className="mb-3">{otherJobNote}</div>}
          <p className="text-sm text-ink-2">Only these details and the job description are sent to Gemini. Your saved details are never changed. Nothing is invented: anything the AI adds that is not in your details is flagged for you to confirm.</p>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 rounded-xl bg-surface-2 p-3 text-sm sm:grid-cols-3" aria-label="Details to send">
            {facts.map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-xs text-ink-2">{k}</dt>
                <dd className="truncate font-medium">{v || "—"}</dd>
              </div>
            ))}
          </dl>
          {!validation.ok && present && (
            <p role="alert" className="mt-3 rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">
              {Object.values(validation.errors).slice(0, 2).join("; ")}. <Link href="/profile" className="underline">Fix it in your details</Link>.
            </p>
          )}
          <label className="mt-4 flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmedFor(e.target.checked ? fingerprint : null)}
              className="mt-0.5 size-4 accent-[var(--accent)]"
            />
            <span>These details are accurate. Send them with the job description to Gemini.</span>
          </label>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button onClick={create} disabled={!ready2go} aria-busy={busy}>
              {busy ? `Creating… ${seconds}s` : draft.review ? "Create again" : "Create my resume"}
            </Button>
            {!ready2go && !busy && why && <span className="text-xs text-ink-2">{why}</span>}
            {!ready2go && !busy && (!profileOk || !jdOk) && (
              <button type="button" onClick={() => goTo(!profileOk ? "profile" : "job")} className="inline-flex min-h-11 items-center text-xs font-medium text-accent underline underline-offset-2 sm:min-h-6">
                {!profileOk ? "Go to the details step" : "Go to the job step"}
              </button>
            )}
          </div>
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer py-2 text-ink-2 hover:text-ink">Use your own Gemini key (free)</summary>
            <div className="mt-2 space-y-1.5">
              <label htmlFor="quick-key" className="block text-xs text-ink-2">
                Get a free key at aistudio.google.com/apikey. It stays in this tab only and is sent only to this app&apos;s server to make your request.
              </label>
              <input id="quick-key" type="password" autoComplete="off" spellCheck={false} value={apiKey} onChange={(e) => saveKey(e.target.value)} placeholder="Paste your Gemini API key" className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm" />
            </div>
          </details>
          {error && (
            <p role="alert" className="mt-4 rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">{error}</p>
          )}
        </Section>
        <StepNav back={() => goTo("job")} next={draft.review && !busy ? { label: "Next: Check", go: () => goTo("check") } : undefined} />
        </Panel>

        {/* 4 to 6 ---- the result: the step on the left, the resume beside it (one at a time on small screens) */}
        {draft.review && (
          <div key={workspace.activeId} className={inResult ? "space-y-4" : "hidden"} aria-label="Your resume">
            <h2 className="font-display text-xl">Your resume{took !== null && <span className="ml-2 text-sm font-normal text-ink-2" role="status">ready in {took}s</span>}</h2>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
              <div className={view === "resume" ? "hidden min-w-0 lg:block" : "min-w-0"}>
                <Panel show={shown === "check"} mounted={mounted("check")}>
                  <p className="text-sm text-ink-2">
                    {toConfirm > 0
                      ? `Start here: the AI added wording to ${toConfirm === 1 ? "one point" : `${toConfirm} points`}. Keep it only if it is true.`
                      : "See how well your resume matches the job, and check what the AI wrote."}
                  </p>
                  <ReviewStep key={draft.review.ledger.map((l) => l.text).join("|")} resume={draft.resume} jd={draft.jd} replaceResume={replaceResume} review={draft.review} setReview={setReview} confirmFirst />
                  <StepNav back={() => goTo("create")} next={{ label: "Next: Edit", go: () => goTo("edit") }} />
                </Panel>

                <Panel show={shown === "edit"} mounted={mounted("edit")}>
                  <div className="[&>div]:mt-0">
                    <PageFit
                      active={shown === "edit" && view === "step"}
                      resume={draft.resume}
                      config={draft.template}
                      jd={draft.jd}
                      onApply={(r, c) => {
                        replaceResume(r);
                        setTemplate(c);
                      }}
                    />
                  </div>
                  <BulletPolish resume={draft.resume} jd={draft.jd} apiKey={apiKey} onChange={replaceResume} />
                  <details className="rounded-2xl border border-line bg-surface p-5">
                    <summary className="cursor-pointer py-2 font-medium">Arrange sections and change the look</summary>
                    <div className="mt-4">
                      <DesignStep resume={draft.resume} config={draft.template} setConfig={setTemplate} parts={["layout", "style"]} />
                    </div>
                  </details>
                  <StepNav back={() => goTo("check")} next={{ label: "Next: Download", go: () => goTo("download") }} />
                </Panel>

                <Panel show={shown === "download"} mounted={mounted("download")}>
                  <SaveNudge kind="done" />
                  {toConfirm > 0 && (
                    <p className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">
                      {toConfirm === 1 ? "One point still needs" : `${toConfirm} points still need`} your confirmation.{" "}
                      <button type="button" onClick={() => goTo("check")} className="inline-flex min-h-6 items-center font-medium underline underline-offset-2">Check before you send it</button>
                    </p>
                  )}
                  <DesignStep resume={draft.resume} config={draft.template} setConfig={setTemplate} parts={["export"]} />
                  {draft.job && (
                    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between" aria-label="Saved application">
                      <p className="min-w-0 break-words text-sm" role="status">
                        Saved to your applications as <strong>{jobName(draft.job)}</strong> <span className="text-ink-2">({STATUS_LABEL[draft.job.status]})</span>.
                      </p>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        {draft.job.status === "saved" && (
                          <Button variant="ghost" className="min-h-11 w-full sm:w-auto" onClick={() => setJob((j) => (j ? { ...j, status: "applied", appliedAt: j.appliedAt ?? Date.now() } : j))}>Mark as applied</Button>
                        )}
                        <Link href="/jobs" className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-medium hover:bg-surface-2 sm:w-auto">See all applications</Link>
                      </div>
                    </div>
                  )}
                  <CoverLetter resume={printable} jd={draft.jd} company={draft.job?.company || jobCompany} apiKey={apiKey} saved={draft.letter} onSave={setLetter} />
                  {draft.versions.length > 0 && (
                    <Card>
                      <h2 className="font-display text-xl">Earlier versions</h2>
                      <p className="mt-1 text-sm text-ink-2">Each time you make this resume again for the same job, the one before it is kept here.</p>
                      <ul className="mt-3 space-y-2" aria-label="Earlier versions">
                        {draft.versions.map((v, i) => (
                          <li key={`${v.at}-${i}`} className="flex flex-col gap-2 rounded-lg bg-surface-2/60 p-3 sm:flex-row sm:items-center sm:justify-between">
                            <span className="min-w-0 text-sm">
                              <strong>{v.label}</strong> <span className="text-ink-2">· {v.at ? new Date(v.at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : ""} · {v.resume.experience.reduce((n, e) => n + e.bullets.length, 0)} points</span>
                            </span>
                            <Button
                              variant="ghost"
                              className="min-h-11 w-full sm:w-auto"
                              onClick={() => {
                                const now = { at: Date.now(), label: "Before you restored", resume: draft.resume };
                                setVersions((list) => [now, ...list.filter((_, j) => j !== i)].slice(0, MAX_VERSIONS));
                                replaceResume(v.resume);
                              }}
                            >
                              Restore this version
                            </Button>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  )}
                  <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
                    <Button
                      variant="ghost"
                      className="min-h-11 w-full sm:w-auto"
                      onClick={() => {
                        if (workspace.create("New job", "profile")) {
                          setJobTitle("");
                          setJobCompany("");
                          setJobUrl("");
                          setTook(null);
                          goTo("job");
                        } else setJobError("You have 20 saved resumes, which is the limit. Open Applications and delete one you no longer need.");
                      }}
                    >
                      Start another job
                    </Button>
                  </div>
                  {jobError && <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">{jobError}</p>}
                  <p className="text-center text-sm text-ink-2">
                    Want to fine-tune it? <Link href="/studio" className="text-accent underline-offset-4 hover:underline">Open it in the workspace</Link>.
                  </p>
                  <StepNav back={() => goTo("edit")} />
                </Panel>
              </div>

              <div className={view === "resume" ? "min-w-0" : "hidden min-w-0 lg:block"}>
                <div className="space-y-3 lg:sticky lg:top-[calc(var(--nav-h)+6rem)]">
                  <div className="flex items-center gap-2">
                    <label htmlFor="quick-look" className="shrink-0 text-sm font-medium">Resume template</label>
                    <select id="quick-look" value={inPresets ? draft.template.id : "custom"} onChange={(e) => setTemplate(presetById(e.target.value).config)} className="min-h-11 w-full min-w-0 rounded-lg border border-line bg-surface px-3 py-2 text-sm">
                      {templateOptions(inPresets)}
                    </select>
                  </div>
                  <div tabIndex={0} role="region" aria-label="Resume preview" className="rounded-xl bg-surface-2/60 p-3 lg:max-h-[calc(100vh-var(--nav-h)-10.5rem)] lg:overflow-auto">
                    <div className="mx-auto max-w-[40rem]">
                      <PageMarks paper={draft.template.paper} marginIn={draft.template.marginIn}>
                        <ResumePaper resume={draft.resume} config={draft.template} />
                      </PageMarks>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        </div>
        </main>
      </div>

      {/* Print-only copy (real points, @page margins) so "Download PDF" prints just the resume. */}
      <div className="print-only">
        <style>{`@page { size: ${draft.template.paper === "a4" ? "A4" : "letter"}; margin: ${draft.template.marginIn}in; }`}</style>
        <ResumePaper resume={printable} config={draft.template} mode="print" />
      </div>
    </>
  );
}
