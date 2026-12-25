'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  Check,
  ChevronRight,
  Clock3,
  Coins,
  Copy,
  KeyRound,
  LockKeyhole,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldMinus,
  ShieldPlus,
  Users,
} from 'lucide-react';
import { api, errorMessage, utc } from '@/lib/api';
import styles from './AdminDirectory.module.css';

const columns = {
  username: 'Account',
  created_at: 'Joined',
  last_active_at: 'Last active',
  active_ms: 'Active time',
  spent: 'Credits spent',
  credits: 'Balance',
};
type Sort = keyof typeof columns;
type Query = { search: string; offset: number; sort: Sort; direction: 'desc' | 'asc'; admins_only: boolean };
type Directory = {
  total: number;
  page_size: number;
  summary: { users: number; active_week: number; spent: number; active_ms: number; pending: number };
  items: {
    user_id: string;
    role: 'admin' | 'configured_admin' | 'member';
    admin_version: number;
    is_self: boolean;
    username: string;
    email: string;
    created_at: string | null;
    last_active_at: string | null;
    active_ms: number | null;
    spent: number;
    credits: number | null;
    pending: boolean;
  }[];
};
type Member = Directory['items'][number];

function RoleDialog({
  member,
  close,
  onSaved,
}: {
  member: Member;
  close: () => void;
  onSaved: (message: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const promote = member.role === 'member';
  const Icon = promote ? ShieldPlus : ShieldMinus;
  const action = promote ? 'Make admin' : 'Remove admin';

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    const password = new FormData(form).get('password');
    form.reset();
    setError('');
    setSaving(true);
    try {
      await api('auth/admin-role', {
        user_id: member.user_id,
        role: promote ? 'admin' : 'member',
        version: member.admin_version,
        password,
      });
      onSaved(
        promote
          ? member.username + ' now has full admin access.'
          : 'Removed admin access for ' + member.username + '.',
      );
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <dialog
      className={styles.dialog}
      ref={dialog}
      aria-labelledby="role-title"
      aria-describedby="role-description"
      onCancel={(event) => {
        if (saving) event.preventDefault();
      }}
      onClose={close}
    >
      <form onSubmit={submit} method="post">
        <h2 id="role-title">
          <Icon size={22} />
          {promote ? 'Grant full admin access?' : 'Remove admin access?'}
        </h2>
        <div className={styles.account}>
          <strong>{member.username}</strong>
          <span>{member.email}</span>
        </div>
        <p id="role-description">
          {promote
            ? 'This person can view all users and their activity, grant or decline credits, and add or remove other admins.'
            : 'This person will lose access to the admin portal. Their account, projects and credits will stay intact. Admins they appointed will keep their access.'}
        </p>
        {promote && (
          <p className={styles.caution}>
            Confirm the username with the person first. VerboX does not verify signup emails.
          </p>
        )}
        <label>
          Your password
          <input
            className="work-field"
            type="password"
            name="password"
            required
            maxLength={72}
            autoComplete="current-password"
            disabled={saving}
          />
        </label>
        {error && (
          <p className={styles.caution} role="alert">
            {error}
          </p>
        )}
        <div className={styles.actions}>
          <button
            className="work-btn subtle"
            type="button"
            onClick={() => dialog.current?.close()}
            disabled={saving}
          >
            Cancel
          </button>
          <button className="work-btn" disabled={saving} type="submit">
            {saving ? 'Saving…' : action}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function ResetDialog({ member, close }: { member: Member; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    const password = new FormData(form).get('password');
    form.reset();
    setError('');
    setSaving(true);
    try {
      const result = await api<{ link: string }>('auth/admin/reset-link', { user_id: member.user_id, password });
      setLink(result.link);
    } catch (err) {
      setError(errorMessage(err));
    }
    setSaving(false);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setError('Copy failed. Select the link and copy it manually.');
    }
  }

  return (
    <dialog
      className={styles.dialog}
      ref={dialog}
      aria-labelledby="reset-title"
      onCancel={(event) => {
        if (saving) event.preventDefault();
      }}
      onClose={close}
    >
      <form onSubmit={submit} method="post">
        <h2 id="reset-title">
          <KeyRound size={22} />
          {link ? 'Reset link ready' : 'Create a password reset link?'}
        </h2>
        <div className={styles.account}>
          <strong>{member.username}</strong>
          <span>{member.email}</span>
        </div>
        {link ? (
          <>
            <p>
              Send this link to {member.username} through a private channel. It works once and expires in 30
              minutes. Creating another link cancels this one.
            </p>
            <input
              className="work-field"
              readOnly
              value={link}
              aria-label="Password reset link"
              onFocus={(event) => event.currentTarget.select()}
            />
          </>
        ) : (
          <>
            <p>
              Use this only when the person cannot receive the reset email, for example because their signup
              email is wrong. Anyone holding the link can take over the account.
            </p>
            <p className={styles.caution}>
              Confirm the person&apos;s identity first. VerboX does not verify signup emails.
            </p>
            <label>
              Your password
              <input
                className="work-field"
                type="password"
                name="password"
                required
                maxLength={72}
                autoComplete="current-password"
                disabled={saving}
              />
            </label>
          </>
        )}
        {error && (
          <p className={styles.caution} role="alert">
            {error}
          </p>
        )}
        <div className={styles.actions}>
          <button
            className="work-btn subtle"
            type="button"
            onClick={() => dialog.current?.close()}
            disabled={saving}
          >
            {link ? 'Done' : 'Cancel'}
          </button>
          {link ? (
            <button className="work-btn" type="button" onClick={copy}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
          ) : (
            <button className="work-btn" disabled={saving} type="submit">
              {saving ? 'Creating…' : 'Create link'}
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}

function duration(ms: number | null) {
  if (ms === null) return 'No data';
  if (ms < 1000 && ms > 0) return '<1s';
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  if (hours > 0) return hours.toLocaleString() + 'h ' + (minutes % 60) + 'm';
  return minutes ? minutes + 'm ' + (seconds % 60) + 's' : seconds + 's';
}

function DateCell({ value, withTime = false }: { value: string | null; withTime?: boolean }) {
  if (!value) return <span className={styles.muted}>No data</span>;
  const stamp = /(Z|[+-]\d\d:\d\d)$/.test(value) ? value : value + 'Z';
  const date = new Date(stamp);
  return (
    <time dateTime={stamp} title={utc(value)}>
      {date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
      {withTime && (
        <small>{date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</small>
      )}
    </time>
  );
}

export default function AdminDirectory({ onPending }: { onPending: (count: number) => void }) {
  const [query, setQuery] = useState<Query>({
    search: '',
    offset: 0,
    sort: 'created_at',
    direction: 'desc',
    admins_only: false,
  });
  const [target, setTarget] = useState<Member>();
  const [resetTarget, setResetTarget] = useState<Member>();
  const [notice, setNotice] = useState('');
  const [text, setText] = useState('');
  const [data, setData] = useState<Directory>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const search = text.trim();
    if (search === query.search) return;
    const timer = window.setTimeout(() => setQuery((q) => ({ ...q, offset: 0, search })), 250);
    return () => window.clearTimeout(timer);
  }, [text, query.search]);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    api<Directory>('billing/admin/users', query)
      .then((result) => {
        if (!current) return;
        if (query.offset > 0 && query.offset >= result.total) {
          setQuery((q) => ({ ...q, offset: 0 }));
          return;
        }
        onPending(result.summary.pending);
        setData(result);
      })
      .catch((err) => {
        if (!current) return;
        setData(undefined);
        setError(errorMessage(err));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [query, refresh, onPending]);

  function sortBy(sort: Sort) {
    const ascending = query.sort === sort ? query.direction === 'desc' : sort === 'username';
    setQuery({ ...query, sort, direction: ascending ? 'asc' : 'desc', offset: 0 });
  }

  const summary = data?.summary;
  const totals = [
    { label: 'Total users', value: summary?.users.toLocaleString(), icon: Users },
    { label: 'Active in last 7 days', value: summary?.active_week.toLocaleString(), icon: Activity },
    { label: 'Total active time', value: summary ? duration(summary.active_ms) : undefined, icon: Clock3 },
    { label: 'Credits spent', value: summary?.spent.toLocaleString(), icon: Coins },
  ];
  const fields = Object.keys(columns) as Sort[];
  const Direction = query.direction === 'asc' ? ArrowUp : ArrowDown;

  return (
    <div className={styles.directory}>
      <dl className={styles.summary} aria-label="All accounts">
        {totals.map(({ label, value, icon: Icon }) => (
          <div key={label}>
            <dt>
              <Icon size={16} />
              {label}
            </dt>
            <dd>{value ?? '—'}</dd>
          </div>
        ))}
      </dl>
      <section className={styles.panel} aria-label="User directory">
        <div className={styles.toolbar}>
          <h2>{query.admins_only ? 'Administrators' : 'All users'}</h2>
          <label className={styles.search}>
            <Search size={16} />
            <input
              value={text}
              type="search"
              aria-label="Search users"
              placeholder="Search username or email"
              maxLength={254}
              onChange={(event) => setText(event.target.value)}
            />
          </label>
          <button
            className={'work-btn ' + (query.admins_only ? '' : 'subtle')}
            aria-pressed={query.admins_only}
            onClick={() => setQuery((q) => ({ ...q, offset: 0, admins_only: !q.admins_only }))}
          >
            <ShieldCheck size={15} /> Admins only
          </button>
          <button className="work-btn subtle" disabled={loading} onClick={() => setRefresh((r) => r + 1)}>
            <RefreshCw size={15} className={loading ? 'motion-safe:animate-spin' : ''} />
            Refresh
          </button>
          <div className={styles.mobileSort}>
            <select
              aria-label="Sort users by"
              className="work-field"
              value={query.sort}
              onChange={(e) => sortBy(e.target.value as Sort)}
            >
              {fields.map((key) => (
                <option key={key} value={key}>
                  {columns[key]}
                </option>
              ))}
            </select>
            <button
              className="work-btn subtle"
              onClick={() => sortBy(query.sort)}
              aria-label="Reverse sort order"
            >
              <Direction size={15} />
              {query.direction === 'asc' ? 'Ascending' : 'Descending'}
            </button>
          </div>
        </div>
        {notice && (
          <div className={styles.notice} role="status">
            <ShieldCheck size={16} />
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')}>
              Dismiss
            </button>
          </div>
        )}
        {error && (
          <p className={styles.message} role="alert">
            {error}
          </p>
        )}
        {!data && !error && (
          <p className={styles.message} role="status">
            Loading accounts…
          </p>
        )}
        {data &&
          (data.total ? (
            <>
              <table className={styles.table} aria-label="User activity and credits" aria-busy={loading}>
                <thead>
                  <tr>
                    {fields.map((key) => {
                      const selected = query.sort === key;
                      const Icon = selected ? Direction : ArrowUpDown;
                      return (
                        <th
                          scope="col"
                          key={key}
                          aria-sort={
                            selected ? (query.direction === 'asc' ? 'ascending' : 'descending') : undefined
                          }
                        >
                          <button onClick={() => sortBy(key)}>
                            {columns[key]}
                            <Icon size={14} />
                          </button>
                        </th>
                      );
                    })}
                    <th scope="col">Access</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((row) => (
                    <tr key={row.user_id}>
                      <th scope="row">
                        <div className={styles.identity}>
                          <span aria-hidden="true">{row.username.slice(0, 2).toUpperCase()}</span>
                          <div>
                            <strong>{row.username}</strong>
                            {row.role !== 'member' && <span className={styles.adminBadge}>Admin</span>}
                            {row.is_self && <span className={styles.you}>You</span>}
                            {row.pending && <span className={styles.badge}>Request pending</span>}
                            <a href={'mailto:' + encodeURIComponent(row.email).replace('%40', '@')}>
                              {row.email}
                            </a>
                          </div>
                        </div>
                      </th>
                      <td data-label={columns.created_at}>
                        <DateCell value={row.created_at} />
                      </td>
                      <td data-label={columns.last_active_at}>
                        <DateCell value={row.last_active_at} withTime />
                      </td>
                      <td
                        data-label={columns.active_ms}
                        className={row.active_ms === null ? styles.muted : undefined}
                      >
                        {duration(row.active_ms)}
                      </td>
                      <td data-label={columns.spent}>
                        <b>{row.spent.toLocaleString()}</b>
                      </td>
                      <td data-label={columns.credits}>{row.credits?.toLocaleString() ?? 'No data'}</td>
                      <td className={styles.access}>
                        {row.role === 'configured_admin' ? (
                          <span className={styles.protected} title="Managed in deployment settings">
                            <LockKeyhole size={13} /> Protected
                          </span>
                        ) : row.is_self ? (
                          <span className={styles.protected}>Your account</span>
                        ) : (
                          <>
                          <button
                            type="button"
                            className={styles.roleButton}
                            disabled={loading}
                            aria-label={
                              (row.role === 'member' ? 'Make admin for ' : 'Remove admin for ') + row.username
                            }
                            onClick={() => {
                              setNotice('');
                              setTarget(row);
                            }}
                          >
                            {row.role === 'member' ? (
                              <>
                                <ShieldPlus size={14} /> Make admin
                              </>
                            ) : (
                              <>
                                <ShieldMinus size={14} /> Remove admin
                              </>
                            )}
                          </button>
                          {row.role === 'member' && (
                            <button
                              type="button"
                              className={styles.roleButton}
                              disabled={loading}
                              aria-label={'Create password reset link for ' + row.username}
                              onClick={() => {
                                setNotice('');
                                setResetTarget(row);
                              }}
                            >
                              <KeyRound size={14} /> Reset link
                            </button>
                          )}
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className={styles.pagination}>
                <span aria-live="polite">
                  {loading
                    ? 'Updating…'
                    : query.offset +
                      1 +
                      '–' +
                      (query.offset + data.items.length) +
                      ' of ' +
                      data.total.toLocaleString()}
                </span>
                <button
                  className="work-btn subtle"
                  aria-label="Previous page"
                  disabled={loading || !query.offset}
                  onClick={() => setQuery({ ...query, offset: Math.max(0, query.offset - data.page_size) })}
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  className="work-btn subtle"
                  aria-label="Next page"
                  disabled={loading || query.offset + data.page_size >= data.total}
                  onClick={() => setQuery({ ...query, offset: query.offset + data.page_size })}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </>
          ) : (
            <p className={styles.message} role="status">
              No users match this search.{' '}
              <button className="underline" onClick={() => setText('')}>
                Clear search
              </button>
            </p>
          ))}
      </section>
      {resetTarget && <ResetDialog member={resetTarget} close={() => setResetTarget(undefined)} />}
      {target && (
        <RoleDialog
          member={target}
          close={() => setTarget(undefined)}
          onSaved={(message) => {
            setTarget(undefined);
            setNotice(message);
            setRefresh((r) => r + 1);
          }}
        />
      )}
      <p className="work-muted">
        Active time estimates focused portal use and pauses after one idle minute. “No data” means no
        measurement is available. Spending includes settled audits and comparisons after refunds. Balances
        exclude pending charges.
      </p>
    </div>
  );
}
