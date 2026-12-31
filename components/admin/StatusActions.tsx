'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import type { BusinessStatus } from '@/models/Business';

type Decision = 'approved' | 'rejected';

const COPY: Record<Decision, { button: string; title: string; text: string }> = {
  approved: { button: 'Approve', title: 'Approve this business?', text: 'will appear on the public website.' },
  rejected: { button: 'Reject', title: 'Reject this business?', text: 'will be hidden from the public website.' },
};

export default function StatusActions({ id, name, status }: { id: string; name: string; status: BusinessStatus }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [decision, setDecision] = useState<Decision>('approved');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function ask(next: Decision) {
    setDecision(next);
    setError('');
    dialog.current?.showModal();
  }

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/admin/businesses/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: decision }),
      });
      if (response.status === 401) {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load drops cached signed-in pages
        window.location.assign('/admin/login');
        return;
      }
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setError(body?.error?.message ?? 'The status was not changed. Please try again.');
      } else {
        dialog.current?.close();
        router.refresh();
      }
    } catch {
      setError('Could not reach the server. Please try again.');
    }
    setBusy(false);
  }

  return (
    <>
      {status !== 'approved' && <button className="btn btn-primary" onClick={() => ask('approved')}>Approve</button>}
      {status !== 'rejected' && <button className="btn btn-danger" onClick={() => ask('rejected')}>Reject</button>}
      <dialog ref={dialog} aria-labelledby={`confirm-${id}`}>
        <h2 id={`confirm-${id}`}>{COPY[decision].title}</h2>
        <p>{name} {COPY[decision].text}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div>
          <button className="btn btn-plain" onClick={() => dialog.current?.close()} disabled={busy}>Cancel</button>
          <button className={`btn ${decision === 'approved' ? 'btn-primary' : 'btn-danger'}`} onClick={confirm} disabled={busy}>
            {busy ? 'Saving…' : COPY[decision].button}
          </button>
        </div>
      </dialog>
    </>
  );
}
