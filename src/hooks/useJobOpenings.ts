import { useCallback, useState } from "react";
import { supabase, JobProfileRow, type Session } from "../lib/supabase";

export function useJobOpenings(session: Session | null) {
  const [jobOpenings, setJobOpenings] = useState<JobProfileRow[]>([]);
  const [jobOpening, setJobOpening] = useState<JobProfileRow | null>(null);
  const [showNewJobOpeningForm, setShowNewJobOpeningForm] = useState(false);
  const [newJobTitle, setNewJobTitle] = useState("");
  const [newJobRequirements, setNewJobRequirements] = useState("");
  const [newJobPublicApply, setNewJobPublicApply] = useState(false);
  const [newJobQuestions, setNewJobQuestions] = useState("");
  const [newJobMustHave, setNewJobMustHave] = useState("");
  const [newJobNiceToHave, setNewJobNiceToHave] = useState("");
  const [newJobScorecardCriteria, setNewJobScorecardCriteria] = useState("");
  const [newJobContextualScreening, setNewJobContextualScreening] = useState(false);
  const [creatingJob, setCreatingJob] = useState(false);
  const [jobError, setJobError] = useState<string | null>(null);
  const [jobListError, setJobListError] = useState<string | null>(null);
  const [deletingJobId, setDeletingJobId] = useState<string | null>(null);
  const [pendingDeleteJob, setPendingDeleteJob] = useState<JobProfileRow | null>(null);

  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [editJobTitle, setEditJobTitle] = useState("");
  const [editJobRequirements, setEditJobRequirements] = useState("");
  const [editJobPublicApply, setEditJobPublicApply] = useState(false);
  const [editJobQuestions, setEditJobQuestions] = useState("");
  const [editJobMustHave, setEditJobMustHave] = useState("");
  const [editJobNiceToHave, setEditJobNiceToHave] = useState("");
  const [editJobScorecardCriteria, setEditJobScorecardCriteria] = useState("");
  const [editJobContextualScreening, setEditJobContextualScreening] = useState(false);
  const [savingJob, setSavingJob] = useState(false);
  const [editJobError, setEditJobError] = useState<string | null>(null);

  const loadJobOpenings = useCallback(async () => {
    if (!session) return;
    setJobListError(null);
    try {
      const { data, error } = await supabase
        .from("job_profiles")
        .select(`
          *,
          profiles!user_id (
            name,
            email
          )
        `)
        .order("created_at", { ascending: false });
      if (error) {
        setJobListError(`Could not load job openings: ${error.message}`);
        return;
      }
      setJobOpenings((data as JobProfileRow[]) ?? []);
    } catch (err) {
      setJobListError(
        `Could not load job openings: ${err instanceof Error ? err.message : "Network error"}`
      );
    }
  // M-3 fix: depend on user ID only, not the full session object (which changes identity on token refresh)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user.id]);


  function buildSlug(title: string): string {
    const base = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "role";
    const suffix = crypto.randomUUID().slice(0, 6);
    return `${base}-${suffix}`;
  }

  function parseQuestions(raw: string): string[] {
    return raw
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  }

  function parseCriteriaConfig(raw: string) {
    return raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name) => ({ name }));
  }

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    if (!session) {
      setJobError("You must be signed in to create a job opening.");
      return;
    }
    if (!newJobTitle.trim() || !newJobRequirements.trim()) {
      setJobError("Please fill in title and requirements.");
      return;
    }
    setCreatingJob(true);
    setJobError(null);
    try {
      const { data, error } = await supabase.from("job_profiles").insert({
        user_id: session.user.id,
        titulo: newJobTitle.trim(),
        requisitos: newJobRequirements.trim(),
        is_public_apply: newJobPublicApply,
        public_slug: buildSlug(newJobTitle.trim()),
        screening_questions: parseQuestions(newJobQuestions),
        structured_requirements: {
          mustHave: parseQuestions(newJobMustHave),
          niceToHave: parseQuestions(newJobNiceToHave),
        },
        scorecard_criteria: parseCriteriaConfig(newJobScorecardCriteria),
        enable_contextual_screening: newJobContextualScreening,
      }).select(`
        *,
        profiles!user_id (
          name,
          email
        )
      `).single();
      if (error) { setJobError(error.message); return; }
      const mappedJob = data as JobProfileRow;
      setJobOpenings((prev) => [mappedJob, ...prev]);
      setJobOpening(mappedJob);
      setNewJobTitle("");
      setNewJobRequirements("");
      setNewJobPublicApply(false);
      setNewJobQuestions("");
      setNewJobMustHave("");
      setNewJobNiceToHave("");
      setNewJobScorecardCriteria("");
      setNewJobContextualScreening(false);
      setShowNewJobOpeningForm(false);
      return mappedJob;
    } catch (err) {
      setJobError(err instanceof Error ? err.message : "Failed to create job opening");
    } finally {
      setCreatingJob(false);
    }
  }

  /** Shows the ConfirmModal for job deletion. */
  function requestDeleteJob(v: JobProfileRow) {
    setPendingDeleteJob(v);
  }

  /** Cancels the pending job delete. */
  function cancelDeleteJob() {
    setPendingDeleteJob(null);
  }

  /**
   * Performs the actual job deletion after confirmation.
   * Storage cleanup is handled by delete_document_storage_files() trigger cascading
   * through the documents table when the job profile is deleted.
   */
  async function handleDeleteJob(v: JobProfileRow) {
    setPendingDeleteJob(null);
    setDeletingJobId(v.id);
    const prevJob = jobOpening;
    setJobOpenings((prev) => prev.filter((x) => x.id !== v.id));
    if (jobOpening?.id === v.id) setJobOpening(null);

    try {
      const { error } = await supabase.from("job_profiles").delete().eq("id", v.id);

      if (error) {
        setJobOpenings((prev) => [v, ...prev].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        ));
        if (prevJob?.id === v.id) setJobOpening(prevJob);
        setJobListError(`Could not delete "${v.titulo}": ${error.message}`);
      }
    } catch (err) {
      setJobOpenings((prev) => [v, ...prev].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ));
      if (prevJob?.id === v.id) setJobOpening(prevJob);
      setJobListError(
        `Could not delete "${v.titulo}": ${err instanceof Error ? err.message : "Network error"}`
      );
    } finally {
      setDeletingJobId(null);
    }
  }

  function startEditJob(v: JobProfileRow) {
    setEditingJobId(v.id);
    setEditJobTitle(v.titulo);
    setEditJobRequirements(v.requisitos);
    setEditJobPublicApply(!!v.is_public_apply);
    setEditJobQuestions((v.screening_questions ?? []).join("\n"));
    setEditJobMustHave((v.structured_requirements?.mustHave ?? []).join("\n"));
    setEditJobNiceToHave((v.structured_requirements?.niceToHave ?? []).join("\n"));
    setEditJobScorecardCriteria((v.scorecard_criteria ?? []).map((c) => c.name).join(", "));
    setEditJobContextualScreening(!!v.enable_contextual_screening);
    setEditJobError(null);
    setShowNewJobOpeningForm(false);
  }

  async function handleSaveEditJob(e: React.FormEvent) {
    e.preventDefault();
    if (!editingJobId || !editJobTitle.trim() || !editJobRequirements.trim()) {
      setEditJobError("Please fill in title and requirements.");
      return;
    }
    const existing = jobOpenings.find((j) => j.id === editingJobId);
    setSavingJob(true);
    setEditJobError(null);
    try {
      const { data, error } = await supabase.from("job_profiles")
        .update({
          titulo: editJobTitle.trim(),
          requisitos: editJobRequirements.trim(),
          is_public_apply: editJobPublicApply,
          public_slug: existing?.public_slug || buildSlug(editJobTitle.trim()),
          screening_questions: parseQuestions(editJobQuestions),
          structured_requirements: {
            mustHave: parseQuestions(editJobMustHave),
            niceToHave: parseQuestions(editJobNiceToHave),
          },
          scorecard_criteria: parseCriteriaConfig(editJobScorecardCriteria),
          enable_contextual_screening: editJobContextualScreening,
        })
        .eq("id", editingJobId)
        .select(`
          *,
          profiles!user_id (
            name,
            email
          )
        `)
        .single();
      if (error) { setEditJobError(error.message); return; }
      const mappedJob = data as JobProfileRow;
      setJobOpenings((prev) => prev.map((j) => (j.id === editingJobId ? mappedJob : j)));
      if (jobOpening?.id === editingJobId) setJobOpening(mappedJob);
      setEditingJobId(null);
    } catch (err) {
      setEditJobError(err instanceof Error ? err.message : "Failed to save job opening");
    } finally {
      setSavingJob(false);
    }
  }

  /** Reset job-related state on logout */
  function resetJobs() {
    setJobOpening(null);
    setJobOpenings([]);
  }

  return {
    jobOpenings,
    jobOpening,
    setJobOpening,
    showNewJobOpeningForm,
    setShowNewJobOpeningForm,
    newJobTitle,
    setNewJobTitle,
    newJobRequirements,
    setNewJobRequirements,
    newJobPublicApply,
    setNewJobPublicApply,
    newJobQuestions,
    setNewJobQuestions,
    newJobMustHave,
    setNewJobMustHave,
    newJobNiceToHave,
    setNewJobNiceToHave,
    newJobScorecardCriteria,
    setNewJobScorecardCriteria,
    newJobContextualScreening,
    setNewJobContextualScreening,
    creatingJob,
    jobError,
    jobListError,
    deletingJobId,
    pendingDeleteJob,
    requestDeleteJob,
    cancelDeleteJob,
    editingJobId,
    setEditingJobId,
    editJobTitle,
    setEditJobTitle,
    editJobRequirements,
    setEditJobRequirements,
    editJobPublicApply,
    setEditJobPublicApply,
    editJobQuestions,
    setEditJobQuestions,
    editJobMustHave,
    setEditJobMustHave,
    editJobNiceToHave,
    setEditJobNiceToHave,
    editJobScorecardCriteria,
    setEditJobScorecardCriteria,
    editJobContextualScreening,
    setEditJobContextualScreening,
    savingJob,
    editJobError,
    loadJobOpenings,
    handleCreateJob,
    handleDeleteJob,
    startEditJob,
    handleSaveEditJob,
    resetJobs,
  };
}
