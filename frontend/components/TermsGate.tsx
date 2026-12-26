'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, errorMessage } from '@/lib/api';

/** Covers the workspace until an existing account accepts the current terms. */
export default function TermsGate() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [due, setDue] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // If this check fails, the page reports its own connection error and the next visit asks again.
    api<{ user: { terms_due?: boolean } }>('auth/me')
      .then(({ user }) => setDue(user.terms_due === true))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!due) return;
    dialog.current?.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, [due]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    }
    setBusy(false);
  }

  function accept(e: FormEvent) {
    e.preventDefault();
    void run(async () => {
      await api('auth/terms', { terms: true });
      setDue(false);
    });
  }

  if (!due) return null;
  return (
    <dialog
      ref={dialog}
      aria-labelledby="terms-title"
      // Escape must not dismiss it. Browsers can still close a dialog on a repeated press, so reopen it.
      onCancel={(e) => e.preventDefault()}
      onClose={() => dialog.current?.showModal()}
      className="terms-gate work-card w-[min(92vw,460px)] m-auto"
    >
      <form onSubmit={accept} className="space-y-5">
        <h2 id="terms-title">We’ve updated our Terms and Privacy policy</h2>
        <p>
          They explain what VerboX stores, who can see it and the rules for using it. Please accept them to continue to
          your dashboard.
        </p>
        <label className="terms-agree">
          <input type="checkbox" required autoFocus />
          <span>
            I agree to the{' '}
            <a href="/terms" target="_blank">
              Terms
            </a>{' '}
            and{' '}
            <a href="/privacy" target="_blank">
              Privacy policy
            </a>
          </span>
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            className="work-btn subtle"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api('auth/logout', {});
                window.location.assign('/login');
              })
            }
          >
            Log out
          </button>
          <button className="work-btn" disabled={busy}>
            {busy ? 'Please wait…' : 'Agree and continue'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
