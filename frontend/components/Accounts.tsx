'use client';

import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { ArrowLeft, Inbox as InboxIcon, Mail, RefreshCw, Users } from 'lucide-react';
import AdminDirectory from './AdminDirectory';
import PortalActivity from './PortalActivity';
import TermsGate from './TermsGate';
import { api, errorMessage, utc } from '@/lib/api';
import { Brand } from './PublicNav';
import ThemeToggle from './ThemeToggle';

type CreditRequest = {
  id: string;
  created_at: string;
  kind: 'student' | 'paid';
  amount: number;
  note: string;
  status: 'pending' | 'granted' | 'declined';
  decided_at: string;
  granted: number;
  response: string;
};
type Account = {
  credits: number;
  audit_count: number;
  email: string;
  signup_credits: number;
  credit_started_at: string;
  credit_history: CreditRequest[];
  credit_request?: CreditRequest;
  usage?: { id: string; amount: number; at: string; kind: string; reference: string }[];
};
type Inbox = {
  items: { username: string; email: string; credits: number; credit_request: CreditRequest }[];
  more: boolean;
};

export default function Accounts({ admin = false, student = false }) {
  const [account, setAccount] = useState<Account>();
  const [showUsers, setShowUsers] = useState(admin);
  const [pending, setPending] = useState<number>();
  const [inbox, setInbox] = useState<Inbox>();
  const [offset, setOffset] = useState(0);
  const [isStudent, setStudent] = useState(student);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      if (admin) {
        const result = await api<Inbox>('billing/admin?offset=' + offset);
        setInbox(result);
        if (!result.more) setPending(offset + result.items.length);
        if (!result.items.length && offset) setOffset(Math.max(0, offset - 50));
      } else setAccount(await api<Account>('billing'));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }, [admin, offset]);
  useEffect(() => {
    if (!showUsers) void refresh();
  }, [refresh, showUsers]);

  function changeView(users: boolean) {
    if (users === showUsers) return;
    setFeedback('');
    setError('');
    setInbox(undefined);
    setOffset(0);
    setShowUsers(users);
  }

  async function submit(e: FormEvent<HTMLFormElement>, target?: Inbox['items'][number]) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value');
    const grant = action === 'granted';
    const amount = target && !grant ? 0 : Number(fields.get('amount'));
    const note = String(fields.get('note') || '').trim();
    if (
      target &&
      !confirm(
        grant
          ? 'Grant ' + amount + ' credits to ' + target.username + '?'
          : 'Decline this request from ' + target.username + '?',
      )
    )
      return;
    setBusy(true);
    setFeedback('');
    setError('');
    try {
      if (target) {
        await api('billing/admin/' + target.credit_request.id, {
          status: grant ? 'granted' : 'declined',
          amount,
          note,
        });
        setFeedback(
          grant ? 'Granted ' + amount + ' credits to ' + target.username + '.' : 'Request declined.',
        );
        setPending((value) => (value === undefined ? undefined : Math.max(0, value - 1)));
      } else {
        await api('billing/requests', { amount, kind: isStudent ? 'student' : 'paid', note });
        setFeedback('Request sent. You can track it here.');
      }
      await refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="bg-cream-surface border-b border-cream-border">
        <div
          className={`w-[92%] ${admin ? 'max-w-7xl' : 'max-w-5xl'} mx-auto flex justify-between items-center py-4 gap-3 flex-wrap`}
        >
          <Brand />
          <div className="flex items-center gap-3">
            <a className="work-btn subtle" href="/">
              <ArrowLeft size={14} />
              Dashboard
            </a>
            <ThemeToggle />
          </div>
        </div>
      </header>
      {(admin || account) && <PortalActivity />}
      <TermsGate />
      <main className={`w-[92%] ${admin ? 'max-w-7xl' : 'max-w-5xl'} mx-auto space-y-5 py-8`}>
        <div className="flex flex-wrap justify-between gap-3 items-center">
          <div>
            <h1 className="work-title">{admin ? 'Admin portal' : 'Billing'}</h1>
            {!admin && <p className="work-muted">{account?.email}</p>}
          </div>
          {admin ? (
            <nav
              aria-label="Admin sections"
              className="flex items-center gap-1 p-1 rounded-xl bg-cream-surface border border-cream-border"
            >
              <button
                className={'work-btn ' + (showUsers ? '' : 'subtle !border-transparent')}
                disabled={busy}
                aria-pressed={showUsers}
                onClick={() => changeView(true)}
              >
                <Users size={15} /> All users
              </button>
              <button
                className={'work-btn ' + (!showUsers ? '' : 'subtle !border-transparent')}
                disabled={busy}
                aria-pressed={!showUsers}
                onClick={() => changeView(false)}
              >
                <InboxIcon size={15} /> Credit requests
                {pending !== undefined && (
                  <span className="rounded-md text-xs font-bold bg-orange-100 text-orange-900 px-1.5 py-0.5">
                    {pending}
                  </span>
                )}
              </button>
            </nav>
          ) : (
            <button className="work-btn subtle" onClick={refresh} disabled={busy}>
              <RefreshCw size={15} />
              Refresh
            </button>
          )}
        </div>
        {showUsers && <AdminDirectory onPending={setPending} />}
        {admin && !showUsers && (
          <div className="flex gap-3 flex-wrap justify-between items-center">
            <p className="work-muted">Confirm payment or student eligibility before granting credits.</p>
            <button className="work-btn subtle" onClick={refresh} disabled={busy}>
              <RefreshCw size={15} />
              Refresh
            </button>
          </div>
        )}
        {error && (
          <p className="work-card" role="alert">
            {error}
          </p>
        )}
        {feedback && (
          <p role="status" className="work-card">
            {feedback}
          </p>
        )}
        {!showUsers && !account && !inbox && !error && <p>Loading…</p>}
        {account && (
          <>
            <div className="grid md:grid-cols-2 gap-5">
              <section className="work-card balance">
                <h2>Available credits</h2>
                <strong className="block text-6xl tracking-tight my-5">
                  {account.credits.toLocaleString()}
                </strong>
                <p>
                  {account.audit_count} credits used · {account.signup_credits} free starter credits
                </p>
                <p className="my-5">
                  One credit per AI audit or comparison. Policy checks and human approvals are free.
                </p>
                <a href="/pricing" className="underline">
                  Pricing and student credits
                </a>
              </section>
              {account.credit_request ? (
                <section className="work-card space-y-4">
                  <span className="work-muted">Pending · {utc(account.credit_request.created_at)}</span>
                  <h2>{account.credit_request.amount} credits requested</h2>
                  <p>
                    {account.credit_request.kind === 'student'
                      ? 'Your free student credit application is awaiting review.'
                      : 'We’ll contact you by email to agree on pricing and arrange payment directly.'}
                  </p>
                  <p>{account.credit_request.note}</p>
                </section>
              ) : (
                <form className="work-card space-y-4" onSubmit={(e) => submit(e)}>
                  <h2>Request credits</h2>
                  <label>
                    Request type
                    <select
                      className="work-field"
                      value={isStudent ? 'student' : 'paid'}
                      onChange={(e) => setStudent(e.target.value === 'student')}
                    >
                      <option value="paid">Paid top-up</option>
                      <option value="student">Free student credits</option>
                    </select>
                  </label>
                  <label>
                    Credits
                    <input
                      name="amount"
                      type="number"
                      className="work-field"
                      required
                      min={1}
                      max={100000}
                      defaultValue={100}
                    />
                  </label>
                  <label>
                    {isStudent ? 'School and project' : 'Note (optional)'}
                    <textarea
                      className="work-field"
                      name="note"
                      maxLength={500}
                      required={isStudent}
                      placeholder={
                        isStudent ? 'What are you studying or building?' : 'What do you need credits for?'
                      }
                    />
                  </label>
                  <p>
                    {isStudent
                      ? 'We review student requests individually. Please leave out sensitive documents.'
                      : 'We’ll email a quote. No payment is taken here.'}
                  </p>
                  <button className="work-btn" disabled={busy}>
                    {isStudent ? 'Apply for free credits' : 'Request credits'}
                  </button>
                </form>
              )}
            </div>
            <section className="work-card">
              <h2>Credit history</h2>
              {account.credit_history
                .slice()
                .reverse()
                .map((r) => (
                  <div key={r.id} className="work-row">
                    <div>
                      <strong className="capitalize">
                        {r.kind} request · {r.status}
                      </strong>
                      <p>
                        {utc(r.decided_at)} · Requested {r.amount}
                      </p>
                      {r.response && <p>{r.response}</p>}
                    </div>
                    <strong>+{r.granted}</strong>
                  </div>
                ))}
              <div className="work-row">
                <div>
                  <strong>Starter credits</strong>
                  <p>{utc(account.credit_started_at)}</p>
                </div>
                <strong>+{account.signup_credits}</strong>
              </div>
            </section>
            {!!account.usage?.length && (
              <section className="work-card">
                <h2>Recent usage</h2>
                {account.usage
                  .slice()
                  .reverse()
                  .map((event) => (
                    <div className="work-row" key={event.id + event.kind}>
                      <div>
                        <strong className="capitalize">{event.kind}</strong>
                        <p>
                          {utc(event.at)} · {event.reference}
                        </p>
                      </div>
                      <strong>
                        {event.amount > 0 ? '+' : ''}
                        {event.amount}
                      </strong>
                    </div>
                  ))}
              </section>
            )}
          </>
        )}
        {inbox && (
          <>
            {!inbox.items.length && <p className="work-card">No pending requests.</p>}
            {inbox.items.map((item) => {
              const r = item.credit_request;
              return (
                <article className="work-card grid md:grid-cols-2 gap-6" key={r.id}>
                  <div className="space-y-3">
                    <p>
                      {utc(r.created_at)} · {r.kind === 'paid' ? 'Paid top-up' : 'Student application'}
                    </p>
                    <h2>
                      {item.username} requested {r.amount} credits
                    </h2>
                    <p>{item.credits} available</p>
                    <a
                      className="inline-flex items-center gap-2 underline"
                      href={
                        'mailto:' +
                        encodeURIComponent(item.email).replace('%40', '@') +
                        '?subject=VerboX%20credit%20request'
                      }
                    >
                      <Mail size={15} />
                      {item.email}
                    </a>
                    <p>{r.note}</p>
                  </div>
                  <form className="space-y-3" onSubmit={(e) => submit(e, item)}>
                    <label>
                      Credits to grant
                      <input
                        className="work-field"
                        type="number"
                        min={1}
                        max={100000}
                        name="amount"
                        defaultValue={r.amount}
                        required
                      />
                    </label>
                    <label>
                      Message visible in Billing
                      <textarea name="note" maxLength={500} className="work-field" />
                    </label>
                    <div className="flex gap-2">
                      <button className="work-btn" value="granted" disabled={busy}>
                        Grant credits
                      </button>
                      <button className="work-btn subtle" value="declined" formNoValidate disabled={busy}>
                        Decline
                      </button>
                    </div>
                  </form>
                </article>
              );
            })}
            <div className="flex gap-2">
              {offset > 0 && (
                <button className="work-btn subtle" onClick={() => setOffset(offset - 50)} disabled={busy}>
                  Previous
                </button>
              )}
              {inbox.more && (
                <button className="work-btn subtle" onClick={() => setOffset(offset + 50)} disabled={busy}>
                  Next
                </button>
              )}
            </div>
          </>
        )}
        <a href="/docs/credits#portal-activity" className="work-muted block underline underline-offset-4">
          How active time is measured
        </a>
      </main>
    </>
  );
}
