import React, { useState, useRef, useEffect } from 'react';
import { Organization } from '../types';
import { dataService } from '../services/dataService';
import { FormattedOutput } from './FormattedOutput';
import { useModalFocusTrap } from '../utils/useModalFocusTrap';
import {
  FileText,
  Upload,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Edit2,
  Trash2,
  X,
  RefreshCw,
} from 'lucide-react';

interface BrandRulesSectionProps {
  organization?: Organization | null;
  isOwner: boolean;
  onOrganizationUpdated?: (org: Organization) => void;
}

const MAX_FILE_BYTES = 4 * 1024 * 1024;
const FILE_TOO_LARGE_MSG =
  'Files must be 4 MB or smaller. Try a shorter version or paste the key sections as text.';
const MAX_WORDS = 1500;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

type InputMode = 'file' | 'text';

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function validateBrandFile(file: File, label: string): string | null {
  if (file.size === 0) {
    return `${label} file is empty. Please choose a valid PDF or Word (.docx) file.`;
  }
  if (file.size > MAX_FILE_BYTES) {
    return FILE_TOO_LARGE_MSG;
  }
  const lowerName = file.name.toLowerCase();
  const hasAllowedExt = lowerName.endsWith('.pdf') || lowerName.endsWith('.docx');
  if (!hasAllowedExt) {
    return `${label} must be a PDF (.pdf) or Word (.docx) file.`;
  }
  if (file.type && !ALLOWED_MIME_TYPES.has(file.type)) {
    return `${label} has an unsupported file type (${file.type}). Please upload a PDF or Word (.docx) file.`;
  }
  return null;
}

export const BrandRulesSection: React.FC<BrandRulesSectionProps> = ({
  organization,
  isOwner,
  onOrganizationUpdated,
}) => {
  const existingSummary = organization?.brandRulesSummary?.trim() || '';
  const meta = organization?.brandRulesMeta;
  const existingWordCount = meta?.wordCount ?? countWords(existingSummary);

  const [guidelinesMode, setGuidelinesMode] = useState<InputMode>('file');
  const [talkingPointsMode, setTalkingPointsMode] = useState<InputMode>('file');

  const [guidelinesFile, setGuidelinesFile] = useState<File | null>(null);
  const [talkingPointsFile, setTalkingPointsFile] = useState<File | null>(null);
  const [guidelinesText, setGuidelinesText] = useState('');
  const [talkingPointsText, setTalkingPointsText] = useState('');
  const [replaceExisting, setReplaceExisting] = useState(false);

  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [draftSummary, setDraftSummary] = useState(existingSummary);

  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const guidelinesInputRef = useRef<HTMLInputElement | null>(null);
  const talkingPointsInputRef = useRef<HTMLInputElement | null>(null);
  const removeButtonRef = useRef<HTMLButtonElement | null>(null);
  const removeDialogRef = useRef<HTMLDivElement | null>(null);

  useModalFocusTrap({
    isOpen: confirmRemoveOpen,
    onClose: () => {
      if (!isRemoving) setConfirmRemoveOpen(false);
    },
    dialogRef: removeDialogRef,
    triggerElement: removeButtonRef.current,
  });

  useEffect(() => {
    setDraftSummary(existingSummary);
    setIsEditing(false);
    setConfirmRemoveOpen(false);
    setErrorMsg(null);
    setSuccessMsg(null);
    setGuidelinesFile(null);
    setTalkingPointsFile(null);
    setGuidelinesText('');
    setTalkingPointsText('');
    setReplaceExisting(false);
    if (guidelinesInputRef.current) guidelinesInputRef.current.value = '';
    if (talkingPointsInputRef.current) talkingPointsInputRef.current.value = '';
  }, [organization?.id]);

  const draftWordCount = countWords(draftSummary);
  const isDraftOverLimit = draftWordCount > MAX_WORDS;
  const isDraftEmpty = draftWordCount === 0;

  const hasGuidelinesInput =
    guidelinesMode === 'file' ? Boolean(guidelinesFile) : Boolean(guidelinesText.trim());
  const hasTalkingPointsInput =
    talkingPointsMode === 'file' ? Boolean(talkingPointsFile) : Boolean(talkingPointsText.trim());
  const canSummarize = (hasGuidelinesInput || hasTalkingPointsInput) && !isSummarizing;

  const handleFileChange = (
    slot: 'guidelines' | 'talkingPoints',
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const file = event.target.files?.[0] || null;
    if (!file) {
      if (slot === 'guidelines') setGuidelinesFile(null);
      else setTalkingPointsFile(null);
      return;
    }

    const label = slot === 'guidelines' ? 'Brand guidelines' : 'Talking points';
    const validationError = validateBrandFile(file, label);
    if (validationError) {
      setErrorMsg(validationError);
      event.target.value = '';
      if (slot === 'guidelines') setGuidelinesFile(null);
      else setTalkingPointsFile(null);
      return;
    }

    if (slot === 'guidelines') setGuidelinesFile(file);
    else setTalkingPointsFile(file);
  };

  const clearFile = (slot: 'guidelines' | 'talkingPoints') => {
    if (slot === 'guidelines') {
      setGuidelinesFile(null);
      if (guidelinesInputRef.current) guidelinesInputRef.current.value = '';
    } else {
      setTalkingPointsFile(null);
      if (talkingPointsInputRef.current) talkingPointsInputRef.current.value = '';
    }
  };

  const handleSummarize = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSummarize) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    if (guidelinesMode === 'file' && guidelinesFile) {
      const err = validateBrandFile(guidelinesFile, 'Brand guidelines');
      if (err) {
        setErrorMsg(err);
        return;
      }
    }
    if (talkingPointsMode === 'file' && talkingPointsFile) {
      const err = validateBrandFile(talkingPointsFile, 'Talking points');
      if (err) {
        setErrorMsg(err);
        return;
      }
    }

    setIsSummarizing(true);
    try {
      const result = await dataService.uploadAndSummarizeBrandRules({
        organizationId: organization?.id,
        guidelinesFile: guidelinesMode === 'file' ? guidelinesFile : null,
        talkingPointsFile: talkingPointsMode === 'file' ? talkingPointsFile : null,
        guidelinesText: guidelinesMode === 'text' ? guidelinesText.trim() : undefined,
        talkingPointsText: talkingPointsMode === 'text' ? talkingPointsText.trim() : undefined,
        replaceExisting: Boolean(existingSummary && replaceExisting),
      });
      onOrganizationUpdated?.(result.organization);
      setDraftSummary(result.brandRulesSummary || '');
      setGuidelinesFile(null);
      setTalkingPointsFile(null);
      setGuidelinesText('');
      setTalkingPointsText('');
      setReplaceExisting(false);
      if (guidelinesInputRef.current) guidelinesInputRef.current.value = '';
      if (talkingPointsInputRef.current) talkingPointsInputRef.current.value = '';
      setIsEditing(false);
      setSuccessMsg('Brand Rules summary saved. It will be applied to all tools automatically.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to summarize brand guidelines and talking points.'
      );
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleSaveEdit = async () => {
    if (isDraftEmpty) {
      setErrorMsg('Brand Rules summary cannot be empty. Use Remove to clear it instead.');
      return;
    }
    if (isDraftOverLimit) {
      setErrorMsg(`Brand Rules summary must be ${MAX_WORDS.toLocaleString()} words or fewer.`);
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSaving(true);
    try {
      const result = await dataService.saveBrandRulesSummary(draftSummary.trim(), organization?.id);
      onOrganizationUpdated?.(result.organization);
      setDraftSummary(result.brandRulesSummary || '');
      setIsEditing(false);
      setSuccessMsg('Brand Rules summary updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save Brand Rules summary.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmRemove = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsRemoving(true);
    try {
      const updatedOrg = await dataService.removeBrandRules(organization?.id);
      onOrganizationUpdated?.(updatedOrg);
      setDraftSummary('');
      setIsEditing(false);
      setConfirmRemoveOpen(false);
      setSuccessMsg('Brand Rules removed.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to remove Brand Rules.');
    } finally {
      setIsRemoving(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/70 shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">
                Brand Guidelines &amp; Talking Points
              </h3>
              {existingSummary && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="w-3 h-3" />
                  Applied to all tools
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl">
              Upload up to 2 documents (PDF or Word .docx, 4 MB max each) or paste text. We distill
              them into a concise Brand Rules summary (up to 1,500 words) covering voice, approved
              terms, terms to avoid, key messages, and required phrasing. Original files are never
              stored.
            </p>
          </div>
        </div>

        {!isOwner && (
          <div className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-semibold border border-slate-200 inline-flex items-center gap-1.5 self-start shrink-0">
            <Lock className="w-3.5 h-3.5 text-slate-500" />
            <span>Owner-managed</span>
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span className="flex-1">{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Dismiss error message"
            className="text-rose-500 hover:text-rose-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span className="flex-1">{successMsg}</span>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            aria-label="Dismiss success message"
            className="text-emerald-600 hover:text-emerald-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {!isOwner && (
        <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
          Only the team owner can upload, edit, or remove brand guidelines and talking points.
        </p>
      )}

      {/* Owner upload / paste controls */}
      {isOwner && (
        <form onSubmit={handleSummarize} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Slot 1: Brand guidelines */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={
                    guidelinesMode === 'file' ? 'brand-guidelines-file' : 'brand-guidelines-text'
                  }
                  className="text-xs font-bold text-slate-900"
                >
                  Brand guidelines
                </label>
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setGuidelinesMode('file');
                      setErrorMsg(null);
                    }}
                    className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                      guidelinesMode === 'file'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Upload file
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGuidelinesMode('text');
                      setErrorMsg(null);
                    }}
                    className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                      guidelinesMode === 'text'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Paste text
                  </button>
                </div>
              </div>

              {guidelinesMode === 'file' ? (
                <div className="space-y-2">
                  <input
                    ref={guidelinesInputRef}
                    id="brand-guidelines-file"
                    type="file"
                    accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={(e) => handleFileChange('guidelines', e)}
                    disabled={isSummarizing}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-slate-200 file:text-xs file:font-semibold file:bg-white file:text-slate-800 hover:file:bg-slate-100 file:cursor-pointer cursor-pointer disabled:opacity-60"
                  />
                  {guidelinesFile ? (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs">
                      <span className="truncate font-medium text-slate-800">
                        {guidelinesFile.name}{' '}
                        <span className="text-slate-400">({formatBytes(guidelinesFile.size)})</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => clearFile('guidelines')}
                        aria-label="Clear Brand guidelines file"
                        className="text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      PDF or Word (.docx), 4 MB max.
                    </p>
                  )}
                </div>
              ) : (
                <textarea
                  id="brand-guidelines-text"
                  value={guidelinesText}
                  onChange={(e) => setGuidelinesText(e.target.value)}
                  disabled={isSummarizing}
                  rows={4}
                  placeholder="Paste your brand voice, approved terminology, terms to avoid, and style rules here..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400 disabled:opacity-60"
                />
              )}
            </div>

            {/* Slot 2: Talking points */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={
                    talkingPointsMode === 'file' ? 'talking-points-file' : 'talking-points-text'
                  }
                  className="text-xs font-bold text-slate-900"
                >
                  Talking points
                </label>
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setTalkingPointsMode('file');
                      setErrorMsg(null);
                    }}
                    className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                      talkingPointsMode === 'file'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Upload file
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTalkingPointsMode('text');
                      setErrorMsg(null);
                    }}
                    className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                      talkingPointsMode === 'text'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Paste text
                  </button>
                </div>
              </div>

              {talkingPointsMode === 'file' ? (
                <div className="space-y-2">
                  <input
                    ref={talkingPointsInputRef}
                    id="talking-points-file"
                    type="file"
                    accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={(e) => handleFileChange('talkingPoints', e)}
                    disabled={isSummarizing}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-slate-200 file:text-xs file:font-semibold file:bg-white file:text-slate-800 hover:file:bg-slate-100 file:cursor-pointer cursor-pointer disabled:opacity-60"
                  />
                  {talkingPointsFile ? (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs">
                      <span className="truncate font-medium text-slate-800">
                        {talkingPointsFile.name}{' '}
                        <span className="text-slate-400">
                          ({formatBytes(talkingPointsFile.size)})
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => clearFile('talkingPoints')}
                        aria-label="Clear Talking points file"
                        className="text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      PDF or Word (.docx), 4 MB max.
                    </p>
                  )}
                </div>
              ) : (
                <textarea
                  id="talking-points-text"
                  value={talkingPointsText}
                  onChange={(e) => setTalkingPointsText(e.target.value)}
                  disabled={isSummarizing}
                  rows={4}
                  placeholder="Paste key messages, required phrasing, differentiators, or approved talking points here..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400 disabled:opacity-60"
                />
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="space-y-1">
              {existingSummary && (
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replaceExisting}
                    onChange={(e) => setReplaceExisting(e.target.checked)}
                    disabled={isSummarizing}
                    className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                  />
                  <span>Replace existing summary (otherwise merge with it)</span>
                </label>
              )}
              <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <Upload className="w-3 h-3 text-slate-400" />
                <span>Does not use a generation credit. Original files are not stored.</span>
              </p>
            </div>

            <button
              type="submit"
              disabled={!canSummarize}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 transition-colors"
            >
              {isSummarizing ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Summarizing Brand Rules...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Summarize &amp; Save Brand Rules</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Existing Brand Rules Summary */}
      {existingSummary ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-white border-b border-slate-200">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Brand Rules Summary
                </h4>
                <span className="text-[11px] font-semibold text-slate-500">
                  {existingWordCount.toLocaleString()} / {MAX_WORDS.toLocaleString()} words
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                {meta?.guidelines?.label && (
                  <span>
                    <strong className="text-slate-700">Guidelines:</strong> {meta.guidelines.label}
                  </span>
                )}
                {meta?.talkingPoints?.label && (
                  <span>
                    <strong className="text-slate-700">Talking points:</strong>{' '}
                    {meta.talkingPoints.label}
                  </span>
                )}
                {meta?.updatedAt && (
                  <span>
                    Updated {formatDate(meta.updatedAt)}
                    {meta.updatedByName ? ` by ${meta.updatedByName}` : ''}
                  </span>
                )}
              </div>
            </div>

            {isOwner && !isEditing && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setDraftSummary(existingSummary);
                    setErrorMsg(null);
                    setSuccessMsg(null);
                    setIsEditing(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  ref={removeButtonRef}
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setSuccessMsg(null);
                    setConfirmRemoveOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              </div>
            )}
          </div>

          <div className="p-4">
            {isEditing && isOwner ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="brand-rules-summary-editor"
                    className="text-xs font-bold text-slate-800"
                  >
                    Brand Rules Summary
                  </label>
                  <span
                    className={`text-[11px] font-semibold ${
                      isDraftOverLimit || isDraftEmpty ? 'text-rose-600' : 'text-slate-500'
                    }`}
                  >
                    {draftWordCount.toLocaleString()} / {MAX_WORDS.toLocaleString()} words
                  </span>
                </div>
                <textarea
                  id="brand-rules-summary-editor"
                  value={draftSummary}
                  onChange={(e) => setDraftSummary(e.target.value)}
                  disabled={isSaving}
                  rows={14}
                  className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-800 font-mono focus:outline-none focus:ring-2 ${
                    isDraftOverLimit
                      ? 'border-rose-400 focus:ring-rose-500/20'
                      : 'border-slate-200 focus:ring-rose-500/20 focus:border-rose-400'
                  }`}
                />
                {isDraftOverLimit && (
                  <p className="text-[11px] font-medium text-rose-600">
                    Please trim your summary to {MAX_WORDS.toLocaleString()} words or fewer before
                    saving.
                  </p>
                )}
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftSummary(existingSummary);
                      setErrorMsg(null);
                      setIsEditing(false);
                    }}
                    disabled={isSaving}
                    className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    disabled={isSaving || isDraftEmpty || isDraftOverLimit}
                    className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {isSaving ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <span>Save Changes</span>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <FormattedOutput content={existingSummary} className="text-xs leading-relaxed" />
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-6 text-center">
          <p className="text-xs font-semibold text-slate-700">No brand rules added yet</p>
          <p className="text-[11px] text-slate-500 mt-1">
            {isOwner
              ? 'Upload your Brand guidelines or Talking points above (or paste text) to enforce your voice and required phrasing across every tool.'
              : 'When the team owner adds brand guidelines or talking points, the summary will appear here.'}
          </p>
        </div>
      )}

      {/* Accessible Remove Confirmation Dialog */}
      {confirmRemoveOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            if (!isRemoving) setConfirmRemoveOpen(false);
          }}
        >
          <div
            ref={removeDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-brand-rules-title"
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4 outline-none"
          >
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 id="remove-brand-rules-title" className="text-base font-bold text-slate-900">
                  Remove Brand Rules?
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  This deletes the saved Brand Rules summary for this workspace. Future tool runs
                  will fall back to your basic Brand Profile and the general style guide until you
                  add new rules.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRemoveOpen(false)}
                disabled={isRemoving}
                className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemove}
                disabled={isRemoving}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isRemoving ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Removing...</span>
                  </>
                ) : (
                  <span>Remove Brand Rules</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
