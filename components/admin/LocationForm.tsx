'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { DISTRICT_NAMES, DISTRICT_OF, HERO_IMAGE_COUNT, HERO_IMAGE_MAX_BYTES } from '@/config/locations';
import { heroPhotoUrl } from '@/lib/hero-photo';
import type { AdminLocation } from '@/lib/locations';
import type { HeroImage } from '@/models/Location';
import { send } from './send';

/** A new file is only uploaded when the form is saved, so Cancel leaves nothing in Cloudinary. */
type Slot = { src: string; publicId?: string; file?: File; note?: string } | null;

const NEW_TOWN = '+';
const MAX_MB = HERO_IMAGE_MAX_BYTES / 1024 / 1024;

function pictureSize(src: string) {
  return new Promise<{ width: number; height: number } | null>(resolve => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function advice({ width, height }: { width: number; height: number }) {
  if (height > width) return 'This is an upright picture, so a lot of it will be cut off.';
  return width < 1920 || height < 1080 ? `This picture is ${width} × ${height}. 1920 × 1080 or larger looks sharper.` : undefined;
}

export default function LocationForm({ location, taken }: { location?: AdminLocation; taken: string[] }) {
  const router = useRouter();
  const [district, setDistrict] = useState(location?.district ?? '');
  const [choice, setChoice] = useState(!location ? '' : location.builtIn ? location.town : NEW_TOWN);
  const [newTown, setNewTown] = useState(location && !location.builtIn ? location.town : '');
  const [slots, setSlots] = useState<Slot[]>(() => Array.from({ length: HERO_IMAGE_COUNT }, (_, index) => {
    const image = location?.images[index];
    return image ? { src: heroPhotoUrl(image.url, 'c_limit,w_640'), publicId: image.publicId } : null;
  }));
  const [active, setActive] = useState(location?.isActive ?? true);
  const [busy, setBusy] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const previews = useRef(new Set<string>());
  useEffect(() => {
    const created = previews.current;
    return () => created.forEach(src => URL.revokeObjectURL(src));
  }, []);

  const town = choice === NEW_TOWN ? newTown.replace(/\s+/g, ' ').trim() : choice;
  const complete = slots.every(Boolean);

  const setSlot = (index: number, slot: Slot) => setSlots(all => all.map((old, i) => i === index ? slot : old));
  const setError = (field: string, message: string) => setErrors(all => ({ ...all, [field]: message }));
  /** Swaps an image with the one after it. */
  const swap = (index: number) => setSlots(all => all.map((slot, i) => i === index ? all[index + 1] : i === index + 1 ? all[index] : slot));

  async function choose(index: number, file: File | undefined) {
    if (!file) return;
    const field = `image${index}`;
    setError(field, '');
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return setError(field, 'Choose a PNG, JPG or WebP image.');
    if (file.size > HERO_IMAGE_MAX_BYTES) return setError(field, `This image is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${MAX_MB} MB.`);
    const src = URL.createObjectURL(file);
    previews.current.add(src);
    const size = await pictureSize(src);
    if (!size) return setError(field, 'This file could not be opened as an image.');
    setSlot(index, { src, file, note: advice(size) });
  }

  async function upload(slot: NonNullable<Slot>, file: File, field: string): Promise<Slot> {
    const form = new FormData();
    form.set('data', JSON.stringify({ town }));
    form.set('image', file);
    const { data, error } = await send<{ image: HeroImage }>('/api/admin/locations/images', { method: 'POST', body: form });
    if (error !== undefined) {
      setError(field, error);
      return slot;
    }
    return { src: slot.src, publicId: data.image.publicId };
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const problems: Record<string, string> = {};
    if (!district) problems.district = 'Choose a district.';
    if (!town) problems.town = choice === NEW_TOWN ? 'Enter the name of the town.' : 'Choose a town.';
    else if (choice === NEW_TOWN && !/^[A-Za-z][A-Za-z\d .'()-]{1,39}$/.test(town)) problems.town = 'Use English letters, 2 to 40 characters.';
    setErrors(problems);
    if (Object.keys(problems).length) return;

    const waiting = slots.filter(slot => slot?.file).length;
    setBusy(waiting ? `Uploading ${waiting} ${waiting === 1 ? 'image' : 'images'}…` : 'Saving…');
    const stored = await Promise.all(slots.map((slot, index) => slot?.file ? upload(slot, slot.file, `image${index}`) : slot));
    setSlots(stored); // images that are stored now are not sent again if something else fails
    if (stored.some(slot => slot?.file)) {
      setError('form', 'Not saved. Some images could not be uploaded.');
      setBusy('');
      return;
    }

    setBusy('Saving…');
    const { error, field } = await send(location ? `/api/admin/locations/${location.id}` : '/api/admin/locations', {
      method: location ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ district, town, images: stored.flatMap(slot => slot?.publicId ?? []), isActive: active && complete }),
    });
    if (error !== undefined) {
      setError(field === 'town' || field === 'district' ? field : 'form', error);
      setBusy('');
      return;
    }
    router.push('/admin/locations');
    router.refresh();
  }

  return (
    <form className="panel location-form" onSubmit={save} noValidate>
      <div className="fields">
        <label>District
          <select value={district} disabled={Boolean(busy)} onChange={event => { setDistrict(event.target.value); if (choice !== NEW_TOWN) setChoice(''); }}>
            <option value="">Choose a district</option>
            {DISTRICT_NAMES.map(name => <option key={name}>{name}</option>)}
          </select>
          {errors.district && <span className="error" role="alert">{errors.district}</span>}
        </label>
        <label>Town
          <select value={choice} disabled={!district || Boolean(busy)} onChange={event => setChoice(event.target.value)}>
            <option value="">{district ? 'Choose a town' : 'Choose a district first'}</option>
            {Object.keys(DISTRICT_OF).filter(name => DISTRICT_OF[name] === district).map(name => (
              <option key={name} value={name} disabled={taken.includes(name)}>{taken.includes(name) ? `${name} (already added)` : name}</option>
            ))}
            <option value={NEW_TOWN}>{location && !location.builtIn ? `${location.town} (added town)` : 'Add a new town…'}</option>
          </select>
          {choice !== NEW_TOWN && errors.town && <span className="error" role="alert">{errors.town}</span>}
        </label>
        {choice === NEW_TOWN && (
          <label>Name of the town
            <input value={newTown} maxLength={40} disabled={Boolean(busy)} onChange={event => setNewTown(event.target.value)} />
            {errors.town && <span className="error" role="alert">{errors.town}</span>}
          </label>
        )}
      </div>

      <fieldset disabled={Boolean(busy)}>
        <legend>Hero background images</legend>
        <p className="muted">Three landscape photos, best at 1920 × 1080 or larger. PNG, JPG or WebP, up to {MAX_MB} MB each. Visitors see them in this order.</p>
        <ol className="hero-slots">
          {slots.map((slot, index) => (
            <li key={index}>
              <strong>Image {index + 1}</strong>
              <div className="hero-preview">
                {/* eslint-disable-next-line @next/next/no-img-element -- a local preview, or a small copy from Cloudinary */}
                {slot ? <img src={slot.src} alt={`Preview of image ${index + 1}`} /> : <span className="muted">No image yet</span>}
              </div>
              <div className="row-actions">
                <label className="btn btn-plain">{slot ? 'Replace' : 'Choose image'}
                  <input type="file" accept="image/png,image/jpeg,image/webp" aria-label={`${slot ? 'Replace' : 'Choose'} image ${index + 1}`}
                    onChange={event => { choose(index, event.target.files?.[0]); event.target.value = ''; }} />
                </label>
                {slot && <button type="button" className="btn btn-danger" aria-label={`Remove image ${index + 1}`} onClick={() => setSlot(index, null)}>Remove</button>}
                <button type="button" className="btn btn-plain" aria-label={`Move image ${index + 1} earlier`} disabled={index === 0} onClick={() => swap(index - 1)}>←</button>
                <button type="button" className="btn btn-plain" aria-label={`Move image ${index + 1} later`} disabled={index === slots.length - 1} onClick={() => swap(index)}>→</button>
              </div>
              {slot?.note && <p className="muted">{slot.note}</p>}
              {errors[`image${index}`] && <p className="error" role="alert">{errors[`image${index}`]}</p>}
            </li>
          ))}
        </ol>
      </fieldset>

      <label className="switch">
        <input type="checkbox" role="switch" checked={active && complete} disabled={!complete || Boolean(busy)} onChange={event => setActive(event.target.checked)} />
        <span>
          <strong>Active</strong>
          <span className="muted">
            {complete ? 'Visitors who choose this town see these photos.' : 'Needs all three images. Until then visitors see the normal purple hero.'}
            {choice === NEW_TOWN && ' A new town is in the location list only while it is active.'}
          </span>
        </span>
      </label>

      {errors.form && <p className="error" role="alert">{errors.form}</p>}
      <div className="row-actions">
        <button className="btn btn-primary" disabled={Boolean(busy)}>{busy || 'Save'}</button>
        <Link className="btn btn-plain" href="/admin/locations">Cancel</Link>
      </div>
    </form>
  );
}
