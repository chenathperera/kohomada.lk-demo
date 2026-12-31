'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { CATEGORIES, categoryOf } from '@/config/categories';
import { send } from './send';

/** Moves a business to the right category. That decides which public category page lists it. */
export default function CategoryForm({ id, saved }: { id: string; saved: string }) {
  const router = useRouter();
  const [category, setCategory] = useState(categoryOf(saved).name);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const { error } = await send(`/api/admin/businesses/${id}/category`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ category }),
    });
    setMessage(error === undefined ? { text: `Saved under ${category}.`, failed: false } : { text: error, failed: true });
    if (error === undefined) router.refresh();
    setBusy(false);
  }

  return (
    <form className="category-form" onSubmit={save}>
      <select aria-label="Category" value={category} disabled={busy} onChange={event => { setCategory(event.target.value); setMessage(null); }}>
        {CATEGORIES.map(({ slug, name }) => <option key={slug}>{name}</option>)}
      </select>
      <button className="btn btn-plain" disabled={busy || category === saved}>{busy ? 'Saving…' : 'Save category'}</button>
      {message && <span className={message.failed ? 'error' : undefined} role="status">{message.text}</span>}
    </form>
  );
}
