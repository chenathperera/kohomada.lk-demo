'use client';

import { useState } from 'react';

export default function LogoutButton() {
  const [failed, setFailed] = useState(false);
  async function logout() {
    const ok = await fetch('/api/auth/logout', { method: 'POST' }).then(response => response.ok, () => false);
    // A full page load clears every admin page cached in the browser.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- see above
    if (ok) window.location.assign('/admin/login');
    else setFailed(true);
  }
  return <button className="btn btn-plain" onClick={logout}>{failed ? 'Try again' : 'Log out'}</button>;
}
