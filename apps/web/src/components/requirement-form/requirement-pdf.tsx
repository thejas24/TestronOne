import { useMutation } from "@tanstack/react-query";
import { Check, Copy, FileDown, FileUp, Mail } from "lucide-react";
import { useState } from "react";
import {
  REQUIREMENT_PDF_MAX_BYTES,
  REQUIREMENT_TYPE_LABELS,
  type LeadWorkspace,
  type RequirementPdfPreview,
  type RequirementPdfRow,
} from "@testron/shared";
import { applyRequirementPdf, previewRequirementPdf, requirementPdfUrl } from "@/api/requirementForms";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { formatDate } from "@/lib/format-date";
import { notify } from "@/lib/notify";

/**
 * SPEC-0004-ADD-003: the emailed-PDF route next to the customer link. Staff download a fillable
 * PDF, email it, and upload the returned file; the answers land in the same place as the link's.
 */

/** Copy-ready email for the PDF route (staff attach the downloaded PDF themselves). */
export function pdfEmailMessage(lead: Pick<LeadWorkspace, "contactPerson" | "companyName" | "leadNumber" | "requirementTypes">): string {
  const greeting = lead.contactPerson?.trim() ? `Dear ${lead.contactPerson.trim()},` : "Dear Sir or Madam,";
  const forms = lead.requirementTypes.map((t) => `- ${REQUIREMENT_TYPE_LABELS[t]}`).join("\n");
  return `Subject: Requirement details for ${lead.companyName} (${lead.leadNumber})

${greeting}

Thank you for your enquiry. To prepare the right proposal, please fill in the attached requirements form. It covers:
${forms}

Please type your answers into the fields of the PDF with any PDF reader (Adobe Acrobat Reader, Microsoft Edge, Chrome or Preview), save it and send it back to us by replying to this email. Please do not print and scan it, so we can read your answers directly. If you have drawings or other files, please attach them as well.

Kind regards,
Testron Engineering`;
}

const RESULT: Record<RequirementPdfRow["state"], { keep: string; replace: string; tone: string }> = {
  new: { keep: "Will fill", replace: "Will fill", tone: "text-success-foreground" },
  same: { keep: "No change", replace: "No change", tone: "text-muted-foreground" },
  different: { keep: "Kept (already answered)", replace: "Will replace", tone: "text-warning-foreground" },
};

/** Changes first: answered differently, then new, then unchanged (mostly the pre-filled section 01). */
const ORDER: Record<RequirementPdfRow["state"], number> = { different: 0, new: 1, same: 2 };

export function RequirementPdfActions({ lead, entityId, onApplied }: { lead: LeadWorkspace; entityId: number; onApplied: () => void }) {
  const [emailOpen, setEmailOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const disabled = lead.requirementTypes.length === 0;
  return (
    <>
      {disabled ? (
        <Button type="button" size="sm" variant="secondary" disabled>
          <FileDown className="size-4" aria-hidden /> Download PDF form
        </Button>
      ) : (
        <Button asChild size="sm" variant="secondary">
          <a href={requirementPdfUrl(entityId, lead.id)} download>
            <FileDown className="size-4" aria-hidden /> Download PDF form
          </a>
        </Button>
      )}
      <Button type="button" size="sm" variant="ghost" disabled={disabled} onClick={() => setEmailOpen(true)}>
        <Mail className="size-4" aria-hidden /> PDF email text
      </Button>
      <Button type="button" size="sm" variant="secondary" disabled={disabled} onClick={() => setUploadOpen(true)}>
        <FileUp className="size-4" aria-hidden /> Upload Filled PDF
      </Button>
      {emailOpen ? (
        <Dialog open onClose={() => setEmailOpen(false)} title="Email for the PDF Form" description="Paste this into your own email and attach the downloaded PDF form.">
          <textarea aria-label="PDF email" readOnly rows={12} className="w-full rounded-md border border-border bg-card px-3 py-2 text-label" value={pdfEmailMessage(lead)} />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" onClick={() => { void navigator.clipboard?.writeText(pdfEmailMessage(lead)).then(() => notify.success("Email copied")); }}><Copy aria-hidden />Copy Email</Button>
            <Button type="button" variant="secondary" onClick={() => setEmailOpen(false)}>Done</Button>
          </div>
        </Dialog>
      ) : null}
      {uploadOpen ? <UploadDialog lead={lead} entityId={entityId} onClose={() => setUploadOpen(false)} onApplied={onApplied} /> : null}
    </>
  );
}

function UploadDialog({ lead, entityId, onClose, onApplied }: { lead: LeadWorkspace; entityId: number; onClose: () => void; onApplied: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [preview, setPreview] = useState<RequirementPdfPreview | null>(null);
  const [replace, setReplace] = useState(false);
  const [markSubmitted, setMarkSubmitted] = useState(false);

  const read = useMutation({
    mutationFn: (f: File) => previewRequirementPdf(entityId, lead.id, f),
    onSuccess: (r) => setPreview(r.preview),
    onError: (e) => setFileError(e instanceof Error ? e.message : "The PDF could not be read."),
  });
  const apply = useMutation({
    mutationFn: () => applyRequirementPdf(entityId, lead.id, file!, replace, markSubmitted),
    onSuccess: (r) => {
      notify.success("Answers applied", `${r.applied.filled} filled${replace ? `, ${r.applied.replaced} replaced` : ""}. ${r.fileStored === false ? "The PDF was already in Documents." : "The PDF is saved in Documents."}`);
      onApplied();
      onClose();
    },
    onError: (e) => notify.error("Could not apply the answers", e instanceof Error ? e.message : undefined),
  });

  const pick = (f: File | null) => {
    setPreview(null);
    setFileError(null);
    setFile(f);
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".pdf")) {
      setFileError("Choose a .pdf file.");
      return;
    }
    if (f.size > REQUIREMENT_PDF_MAX_BYTES) {
      setFileError("The PDF must be 10 MB or smaller.");
      return;
    }
    read.mutate(f);
  };

  const willChange = preview ? preview.counts.new + (replace ? preview.counts.different : 0) : 0;

  return (
    <Dialog
      open
      onClose={onClose}
      className="max-w-4xl"
      title="Upload Filled PDF"
      description="Choose the requirements PDF the customer returned. Nothing changes until you apply. Only the PDF downloaded from this lead can be read automatically."
    >
      <label className="block text-label text-muted-foreground" htmlFor="req-pdf-file">Filled PDF</label>
      <input id="req-pdf-file" type="file" accept="application/pdf,.pdf" className="mt-1 block w-full text-table file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-table file:font-medium file:text-secondary-foreground hover:file:bg-secondary/80" onChange={(e) => pick(e.currentTarget.files?.[0] ?? null)} />
      {read.isPending ? <p className="mt-3 text-table text-muted-foreground" role="status">Reading the PDF...</p> : null}
      {fileError ? (
        <p className="mt-3 rounded-md border border-danger-border/30 bg-danger-surface text-danger-foreground px-3 py-2 text-table" role="alert">{fileError}</p>
      ) : null}

      {preview ? (
        <div className="mt-4 flex flex-col gap-3">
          {preview.alreadyUploaded ? (
            <p className="rounded-md border border-warning-border/30 bg-warning-surface px-3 py-2 text-table" role="status">
              This exact file is already in Documents (&quot;{preview.alreadyUploaded.fileName}&quot;, uploaded {formatDate(preview.alreadyUploaded.uploadedAt)}). Applying it again updates the answers only; no second copy is saved.
            </p>
          ) : null}
          {preview.warnings.map((w) => (
            <p key={w} className="rounded-md border border-warning-border/30 bg-warning-surface px-3 py-2 text-table">{w}</p>
          ))}
          {preview.ignoredTypes.length ? (
            <p className="rounded-md border border-warning-border/30 bg-warning-surface px-3 py-2 text-table">
              Answers for {preview.ignoredTypes.map((t) => REQUIREMENT_TYPE_LABELS[t]).join(", ")} are in the PDF but that form is not ticked on this lead, so they are not applied. Tick it and save the types first to include them.
            </p>
          ) : null}
          <p className="text-table" aria-live="polite">
            <strong>{preview.counts.new}</strong> new answers, <strong>{preview.counts.same}</strong> already the same, <strong>{preview.counts.different}</strong> answered differently before.
          </p>
          {preview.rows.length ? (
            <div className="max-h-[45vh] overflow-auto rounded-md border border-border">
              <table className="w-full text-left text-label">
                <thead className="sticky top-0 bg-muted">
                  <tr>
                    <th className="px-2 py-1.5 font-semibold">Question</th>
                    <th className="px-2 py-1.5 font-semibold">Now</th>
                    <th className="px-2 py-1.5 font-semibold">In the PDF</th>
                    <th className="px-2 py-1.5 font-semibold">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {[...preview.rows].sort((x, y) => ORDER[x.state] - ORDER[y.state]).map((r, i) => (
                    <tr key={i} className="border-t border-border align-top">
                      <td className="px-2 py-1.5">
                        <span className="block">{r.label}</span>
                        <span className="text-muted-foreground">{REQUIREMENT_TYPE_LABELS[r.type]} · {r.section}</span>
                      </td>
                      <td className="whitespace-pre-wrap px-2 py-1.5 text-muted-foreground">{r.current || "-"}</td>
                      <td className="whitespace-pre-wrap px-2 py-1.5">{r.incoming}</td>
                      <td className={`px-2 py-1.5 font-medium ${RESULT[r.state].tone}`}>{replace ? RESULT[r.state].replace : RESULT[r.state].keep}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-table text-muted-foreground">No answers were filled in this PDF.</p>
          )}
          {preview.unknownFields.length || preview.skipped.length ? (
            <details className="text-label text-muted-foreground">
              <summary className="cursor-pointer">
                {preview.unknownFields.length + preview.skipped.length} item(s) not applied
              </summary>
              <ul className="mt-1 list-disc pl-5">
                {preview.skipped.map((s, i) => <li key={`s${i}`}>{s.label}: {s.reason}</li>)}
                {preview.unknownFields.map((f) => <li key={f}>Not recognised: {f}</li>)}
              </ul>
            </details>
          ) : null}
          <label className="flex items-center gap-2 text-table">
            <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.currentTarget.checked)} disabled={preview.counts.different === 0} />
            Replace answers already given ({preview.counts.different})
          </label>
          <label className="flex items-center gap-2 text-table">
            <input type="checkbox" checked={markSubmitted} onChange={(e) => setMarkSubmitted(e.currentTarget.checked)} />
            Mark the requirements as submitted
          </label>
          <p className="text-label text-muted-foreground">Applying saves the PDF in this lead's Documents and adds a line to the activity.</p>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" disabled={!preview || !file || apply.isPending} onClick={() => apply.mutate()}>
          <Check aria-hidden />{preview ? `Apply ${willChange} answer${willChange === 1 ? "" : "s"}` : "Apply answers"}
        </Button>
        <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
      </div>
    </Dialog>
  );
}
