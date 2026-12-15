import type { FormEvent } from 'react';
import type { LiveUser } from './liveApi';
import { PageHead } from './ui';

type Props = {
  user: LiveUser;
  busy: boolean;
  onDelete: (password: string) => void;
};

export default function AccountPanel({ user, busy, onDelete }: Props) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get('password') ?? '');
    if (window.confirm('Delete your account? This cannot be undone.')) onDelete(password);
  };

  return (
    <>
      <PageHead title="My account">{user.displayName} · {user.email}</PageHead>
      <h2>Delete my account</h2>
      <div className="sw-card sw-pad">
        <p>This removes your account, your artist and orchestra pages, your follows and your saved tracks. It cannot be undone.</p>
        <p>Finished bookings stay in the other person’s records, without your name, phone number, email address or notes. Cancel or decline any open booking first.</p>
        <form className="live-form single" onSubmit={submit}>
          <label>Your password<input name="password" type="password" autoComplete="current-password" required /></label>
          <button className="live-secondary" disabled={busy}>Delete my account</button>
        </form>
      </div>
    </>
  );
}
