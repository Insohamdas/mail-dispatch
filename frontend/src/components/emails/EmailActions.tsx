'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Pencil, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useEmailDetail } from '../../hooks/useDashboardData';
import { deleteEmail, updateEmail } from '../../lib/api';
import { formatLocalDateTimeInput } from '../../lib/utils';
import type { EmailDetail, EmailItem, EmailUpdate } from '../../types';
import { ReplyEditor, type ReplyBody } from '../compose/ReplyEditor';

const iconClass = 'grid h-7 w-7 place-items-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-35';
const cancelClass = 'rounded-full px-3 py-1.5 text-sm font-medium text-zinc-600 hover:bg-zinc-100 disabled:opacity-50';
const saveClass = 'rounded-full border border-emerald-300 px-3.5 py-1.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50';
const inputClass = 'w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100';

function canEditEmail(email: EmailItem) {
  return email.status === 'SCHEDULED' || email.status === 'RATE_LIMITED';
}

function EditEmailForm({ email, saving, onCancel, onSave }: {
  email: EmailDetail;
  saving: boolean;
  onCancel: () => void;
  onSave: (changes: EmailUpdate) => void;
}) {
  const [recipient, setRecipient] = useState(email.recipient);
  const [subject, setSubject] = useState(email.subject);
  const [initialSchedule] = useState(() => formatLocalDateTimeInput(new Date(email.scheduledAt)));
  const [schedule, setSchedule] = useState(initialSchedule);
  const [body, setBody] = useState<ReplyBody>();
  const initialContent = email.bodyHtml || {
    type: 'doc',
    content: email.body.split(/\r?\n/).map((line) => ({
      type: 'paragraph',
      content: line ? [{ type: 'text', text: line }] : [],
    })),
  };

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!subject.trim()) {
      toast.error('Enter a subject.');
      return;
    }
    if (body && !body.text.trim()) {
      toast.error('Enter a message.');
      return;
    }
    const changedSchedule = schedule !== initialSchedule ? new Date(schedule) : undefined;
    if (changedSchedule && !(changedSchedule.getTime() > Date.now())) {
      toast.error('Choose a scheduled time in the future.');
      return;
    }
    onSave({ recipient: recipient.trim(), subject: subject.trim(), scheduledAt: changedSchedule?.toISOString(), body });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <label className="block space-y-1.5 text-xs font-medium text-zinc-700">
        <span>Recipient</span>
        <input type="email" value={recipient} onChange={(event) => setRecipient(event.target.value)}
          className={inputClass} required autoFocus />
      </label>
      <label className="block space-y-1.5 text-xs font-medium text-zinc-700">
        <span>Subject</span>
        <input value={subject} onChange={(event) => setSubject(event.target.value)}
          className={inputClass} required />
      </label>
      <label className="block space-y-1.5 text-xs font-medium text-zinc-700">
        <span className="block">Scheduled date and time</span>
        <input type="datetime-local" value={schedule} onChange={(event) => setSchedule(event.target.value)}
          className={`${inputClass} sm:w-auto`} required />
      </label>
      <div>
        <p className="mb-1.5 text-xs font-medium text-zinc-700">Message</p>
        <div className="max-h-[42vh] overflow-auto rounded-xl border border-zinc-200 bg-zinc-50 p-3 [&_.reply-content]:min-h-20">
          <ReplyEditor initialContent={initialContent} onChange={setBody} />
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-zinc-100 pt-3">
        <button type="button" onClick={onCancel} className={cancelClass} disabled={saving}>Cancel</button>
        <button type="submit" className={saveClass} disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
      </div>
    </form>
  );
}

export function EmailActions({ email, onDeleted }: { email: EmailItem; onDeleted?: () => void }) {
  const [action, setAction] = useState<'delete' | 'edit' | null>(null);
  const [pending, setPending] = useState(false);
  const [starPending, setStarPending] = useState(false);
  const [starredOverride, setStarredOverride] = useState<boolean>();
  const [deleteStatus, setDeleteStatus] = useState(email.status);
  const detail = useEmailDetail(action === 'edit' ? email.id : null);
  const queryClient = useQueryClient();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const starred = starredOverride ?? email.starred ?? false;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !action) return;
    dialog.showModal();
    return () => dialog.close();
  }, [action]);

  function refreshEmails() {
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: ['emails'] }),
      queryClient.invalidateQueries({ queryKey: ['personal-engine'] }),
      queryClient.invalidateQueries({ queryKey: ['engine-status'] }),
      queryClient.invalidateQueries({ queryKey: ['queue-jobs'] }),
      queryClient.invalidateQueries({ queryKey: ['queue-stats'] }),
      queryClient.invalidateQueries({ queryKey: ['emails-search'] }),
      queryClient.invalidateQueries({ queryKey: ['email-detail', email.id] }),
    ]);
  }

  async function toggleStar() {
    setStarPending(true);
    setStarredOverride(!starred);
    try {
      await updateEmail(email.id, { starred: !starred });
      await refreshEmails();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update star.');
    } finally {
      setStarredOverride(undefined);
      setStarPending(false);
    }
  }

  async function saveChanges(changes: EmailUpdate) {
    setPending(true);
    try {
      await updateEmail(email.id, changes);
      setAction(null);
      toast.success('Email updated');
      await refreshEmails();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update email.');
      await refreshEmails();
    } finally {
      setPending(false);
    }
  }

  async function confirmDelete() {
    setPending(true);
    try {
      await deleteEmail(email.id, deleteStatus);
      setAction(null);
      onDeleted?.();
      toast.success('Email deleted');
      await refreshEmails();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete email.');
      setAction(null);
      await refreshEmails();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-1" onClick={(event) => event.stopPropagation()}>
      <button type="button" onClick={toggleStar} disabled={starPending} aria-label="Star email" aria-pressed={starred}
        title={starred ? 'Unstar email' : 'Star email'} className={iconClass}>
        <Star aria-hidden="true" className={`h-4 w-4 ${starred ? 'fill-amber-400 text-amber-600' : ''}`} />
      </button>
      <button
        type="button"
        onClick={() => {
          setDeleteStatus(email.status);
          setAction('delete');
        }}
        disabled={email.status === 'SENDING'}
        aria-label="Delete email"
        title={email.status === 'SENDING' ? 'This email is being sent' : 'Delete email'}
        className={`${iconClass} hover:bg-rose-50 hover:text-rose-700`}
      >
        <Trash2 aria-hidden="true" className="h-4 w-4" />
      </button>
      {canEditEmail(email) && (
        <button type="button" onClick={() => setAction('edit')} aria-label="Edit email" title="Edit email" className={iconClass}>
          <Pencil aria-hidden="true" className="h-4 w-4" />
        </button>
      )}

      {action && (
        <dialog
          ref={dialogRef}
          aria-labelledby={titleId}
          onCancel={(event) => {
            event.preventDefault();
            if (!pending) setAction(null);
          }}
          className={`fixed inset-0 m-auto w-[calc(100%-2rem)] cursor-default overflow-auto rounded-2xl border border-zinc-200 bg-white p-5 text-left text-zinc-900 shadow-xl backdrop:bg-zinc-900/40 ${action === 'edit' ? 'max-w-3xl' : 'max-w-sm'}`}
        >
          <h2 id={titleId} className="mb-4 text-base font-semibold">{action === 'edit' ? 'Edit email' : 'Delete email?'}</h2>
          {action === 'delete' ? (
            <>
              <p className="break-words text-sm leading-6 text-zinc-600">Delete “{email.subject}” to {email.recipient}?</p>
              {(deleteStatus === 'SCHEDULED' || deleteStatus === 'RATE_LIMITED') && (
                <p className="mt-1 text-sm text-zinc-600">This will cancel its scheduled delivery.</p>
              )}
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" onClick={() => setAction(null)} disabled={pending} className={cancelClass} autoFocus>Cancel</button>
                <button type="button" onClick={confirmDelete} disabled={pending}
                  className="rounded-full bg-rose-700 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50">
                  {pending ? 'Deleting…' : 'Delete email'}
                </button>
              </div>
            </>
          ) : detail.data?.email && canEditEmail(detail.data.email) ? (
            <EditEmailForm email={detail.data.email} saving={pending} onCancel={() => setAction(null)} onSave={saveChanges} />
          ) : (
            <>
              <p className="text-sm text-zinc-600" role="status">
                {detail.isLoading ? 'Loading email…' : detail.isError ? 'Could not load this email.' : 'This email has already started delivery.'}
              </p>
              <button type="button" className={`mt-3 ${cancelClass}`} onClick={() => setAction(null)}>Close</button>
            </>
          )}
        </dialog>
      )}
    </div>
  );
}
