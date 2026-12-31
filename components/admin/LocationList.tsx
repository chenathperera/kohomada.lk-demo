'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { heroPhotoUrl } from '@/lib/hero-photo';
import type { AdminLocation } from '@/lib/locations';
import { send } from './send';

export default function LocationList({ locations }: { locations: (AdminLocation & { changed: string })[] }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState<AdminLocation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const search = query.trim().toLowerCase();
  const rows = locations.filter(({ town, district }) => `${town} ${district}`.toLowerCase().includes(search));

  function ask(location: AdminLocation) {
    setTarget(location);
    setError('');
    dialog.current?.showModal();
  }

  async function remove() {
    if (!target) return;
    setBusy(true);
    const result = await send(`/api/admin/locations/${target.id}`, { method: 'DELETE' });
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    dialog.current?.close();
    router.refresh();
  }

  return (
    <>
      <input className="search" type="search" aria-label="Search locations" placeholder="Search by town or district"
        value={query} onChange={event => setQuery(event.target.value)} />
      <div className="panel">
        {rows.length === 0 ? (
          <p className="empty">{locations.length ? 'No location matches this search.' : 'No locations yet. Every town shows the normal purple hero until you add one.'}</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead><tr><th>Town</th><th>District</th><th>Images</th><th>Status</th><th>Last changed</th><th>Actions</th></tr></thead>
              <tbody>
                {rows.map(location => (
                  <tr key={location.id}>
                    <td>{location.town}</td>
                    <td>{location.district}</td>
                    <td>
                      <div className="thumbs">
                        {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary already sends a small copy */}
                        {location.images.map(image => <img key={image.publicId} src={heroPhotoUrl(image.url, 'c_fill,w_128,h_72')} width={64} height={36} alt="" loading="lazy" />)}
                        {location.images.length === 0 && <span className="muted">None</span>}
                      </div>
                    </td>
                    <td><span className={`status ${location.isActive ? 'status-approved' : 'status-inactive'}`}>{location.isActive ? 'Active' : 'Inactive'}</span></td>
                    <td>{location.changed}</td>
                    <td>
                      <div className="row-actions">
                        <Link className="btn btn-plain" href={`/admin/locations/${location.id}`}>Edit</Link>
                        <button className="btn btn-danger" onClick={() => ask(location)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <dialog ref={dialog} aria-labelledby="delete-location">
        <h2 id="delete-location">Delete {target?.town}?</h2>
        <p>
          Its images are deleted for good. {target?.builtIn
            ? 'Visitors can still choose this town and see the normal purple hero.'
            : 'The town also disappears from the location list. Businesses registered there still show under All Sri Lanka.'}
        </p>
        {error && <p className="error" role="alert">{error}</p>}
        <div>
          <button className="btn btn-plain" onClick={() => dialog.current?.close()} disabled={busy}>Cancel</button>
          <button className="btn btn-danger" onClick={remove} disabled={busy}>{busy ? 'Deleting…' : 'Delete'}</button>
        </div>
      </dialog>
    </>
  );
}
