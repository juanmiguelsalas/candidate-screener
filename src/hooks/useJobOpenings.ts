import { useCallback, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, JobProfileRow } from "../lib/supabase";

export function useJobOpenings(session: Session | null) {
  const [jobOpenings, setJobOpenings] = useState<JobProfileRow[]>([]);
  const [jobOpening, setJobOpening] = useState<JobProfileRow | null>(null);
  const [showNewJobOpeningForm, setShowNewJobOpeningForm] = useState(false);
  const [newJobTitle, setNewJobTitle] = useState("");
  const [newJobRequirements, setNewJobRequirements] = useState("");
  const [creatingJob, setCreatingJob] = useState(false);
  const [jobError, setJobError] = useState<string | null>(null);
  const [jobListError, setJobListError] = useState<string | null>(null);
  const [deletingJobId, setDeletingJobId] = useState<string | null>(null);
  const [pendingDeleteJob, setPendingDeleteJob] = useState<JobProfileRow | null>(null);

  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [editJobTitle, setEditJobTitle] = useState("");
  const [editJobRequirements, setEditJobRequirements] = useState("");
  const [savingJob, setSavingJob] = useState(false);
  const [editJobError, setEditJobError] = useState<string | null>(null);

  const loadJobOpenings = useCallback(async () => {
    if (!session) return;
    setJobListError(null);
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
  // M-3 fix: depend on user ID only, not the full session object (which changes identity on token refresh)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user.id]);


  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    if (!newJobTitle.trim() || !newJobRequirements.trim()) {
      setJobError("Please fill in title and requirements.");
      return;
    }
    setCreatingJob(true);
    setJobError(null);
    const { data, error } = await supabase.from("job_profiles").insert({
      user_id: session!.user.id,
      titulo: newJobTitle.trim(),
      requisitos: newJobRequirements.trim(),
    }).select(`
      *,
      profiles!user_id (
        name,
        email
      )
    `).single();
    setCreatingJob(false);
    if (error) { setJobError(error.message); return; }
    const mappedJob = data as JobProfileRow;
    setJobOpenings((prev) => [mappedJob, ...prev]);
    setJobOpening(mappedJob);
    setNewJobTitle("");
    setNewJobRequirements("");
    setShowNewJobOpeningForm(false);
    return mappedJob;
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
    setJobOpenings((prev) => prev.filter((x) => x.id !== v.id));
    if (jobOpening?.id === v.id) setJobOpening(null);

    const { error } = await supabase.from("job_profiles").delete().eq("id", v.id);

    if (error) {
      setJobOpenings((prev) => [v, ...prev].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ));
      setJobListError(`Could not delete "${v.titulo}": ${error.message}`);
    }
    setDeletingJobId(null);
  }

  function startEditJob(v: JobProfileRow) {
    setEditingJobId(v.id);
    setEditJobTitle(v.titulo);
    setEditJobRequirements(v.requisitos);
    setEditJobError(null);
    setShowNewJobOpeningForm(false);
  }

  async function handleSaveEditJob(e: React.FormEvent) {
    e.preventDefault();
    if (!editingJobId || !editJobTitle.trim() || !editJobRequirements.trim()) {
      setEditJobError("Please fill in title and requirements.");
      return;
    }
    setSavingJob(true);
    setEditJobError(null);
    const { data, error } = await supabase.from("job_profiles")
      .update({ titulo: editJobTitle.trim(), requisitos: editJobRequirements.trim() })
      .eq("id", editingJobId)
      .select(`
        *,
        profiles!user_id (
          name,
          email
        )
      `)
      .single();
    setSavingJob(false);
    if (error) { setEditJobError(error.message); return; }
    const mappedJob = data as JobProfileRow;
    setJobOpenings((prev) => prev.map((j) => (j.id === editingJobId ? mappedJob : j)));
    if (jobOpening?.id === editingJobId) setJobOpening(mappedJob);
    setEditingJobId(null);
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
