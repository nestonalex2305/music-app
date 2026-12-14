import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { liveApi, type AdminContent, type AdminOverview, type AdminProfile, type ProfileKind } from './liveApi';
import { assetUrl, Empty, isVideoFile, PageHead, Photo } from './ui';

type Props = {
  busy: boolean;
  /** Runs a request, showing its notice or error, and resolves to true when it succeeded. */
  run: (action: () => Promise<unknown>, notice?: string) => Promise<boolean>;
  /** Lets the rest of the app reload what changed. */
  onChanged: () => void;
};

type RowProps = {
  kind: ProfileKind;
  profile: AdminProfile;
  busy: boolean;
  change: (action: () => Promise<unknown>, notice: string) => Promise<boolean>;
};

/** Verify or hide one page, and look at what is published on it. */
function ProfileControls({ kind, profile, busy, change }: RowProps) {
  const [content, setContent] = useState<AdminContent | null>(null);
  const [problem, setProblem] = useState('');

  const loadContent = async () => {
    try {
      setContent(await liveApi.adminContent(kind, profile.id));
      setProblem('');
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Could not load the page content.');
    }
  };
  const hide = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get('reason') ?? '');
    void change(() => liveApi.adminProfile(kind, profile.id, { hidden: true, reason }), 'Page hidden.');
  };
  const setHidden = async (type: 'performances' | 'releases', id: string, hidden: boolean) => {
    if (await change(() => liveApi.adminHideContent(type, id, hidden), hidden ? 'Hidden.' : 'Shown again.')) await loadContent();
  };
  const toggle = (type: 'performances' | 'releases', item: { id: string; hiddenAt: string | null }) => (
    <button type="button" className="live-quiet" disabled={busy} onClick={() => setHidden(type, item.id, !item.hiddenAt)}>{item.hiddenAt ? 'Show again' : 'Hide'}</button>
  );

  return (
    <>
      {profile.hiddenAt ? (
        <div className="sw-row">
          <span className="sw-muted">Hidden: {profile.hiddenReason}</span>
          <button type="button" className="live-secondary" disabled={busy} onClick={() => change(() => liveApi.adminProfile(kind, profile.id, { hidden: false }), 'Page is visible again.')}>Unhide page</button>
        </div>
      ) : (
        <>
          <div className="sw-row">
            <button type="button" className="live-secondary" disabled={busy} onClick={() => change(() => liveApi.adminProfile(kind, profile.id, { verified: !profile.verifiedAt }), profile.verifiedAt ? 'Verification removed.' : 'Marked as verified.')}>
              {profile.verifiedAt ? 'Remove verification' : 'Mark verified'}
            </button>
          </div>
          <form className="live-form" onSubmit={hide}>
            <label>Reason for hiding (the owner sees this)<input name="reason" required maxLength={500} /></label>
            <button className="live-secondary" disabled={busy}>Hide page</button>
          </form>
        </>
      )}
      <details className="live-editor sw-admin-preview" onToggle={(event) => { if (event.currentTarget.open && !content) void loadContent(); }}>
        <summary>Review content</summary>
        {problem && <p>{problem}</p>}
        {!content ? !problem && <p>Loading…</p> : (
          <>
            {content.profile.imageUrl && <Photo src={content.profile.imageUrl} />}
            {content.profile.coverUrl && <Photo src={content.profile.coverUrl} />}
            {content.profile.headline && <p><strong>{content.profile.headline}</strong></p>}
            <p>{content.profile.bio || 'No biography.'}</p>
            {content.videos.map((video) => {
              const url = video.mediaAsset?.publicUrl ? assetUrl(video.mediaAsset.publicUrl) : '';
              return (
                <div key={video.id}>
                  <div className="live-track"><span>Video: {video.title}{video.hiddenAt ? ' · hidden' : ''}</span>{toggle('performances', video)}</div>
                  {video.description && <p>{video.description}</p>}
                  {url && (isVideoFile(url) ? <video controls preload="none" src={url} /> : <a className="live-link" href={url} target="_blank" rel="noreferrer">Open link ↗</a>)}
                </div>
              );
            })}
            {content.releases.map((release) => (
              <div className="live-track" key={release.id}>
                <span>Release: {release.title} ({release.tracks.map((track) => track.title).join(', ') || 'no tracks'}){release.hiddenAt ? ' · hidden' : ''}</span>
                {toggle('releases', release)}
              </div>
            ))}
          </>
        )}
      </details>
    </>
  );
}

const label = (kind: ProfileKind) => (kind === 'artist' ? 'Artist' : 'Orchestra');

export default function AdminPanel({ busy, run, onChanged }: Props) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => setOverview(await liveApi.adminOverview()), []);
  useEffect(() => { void run(load); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const change = async (action: () => Promise<unknown>, notice: string) => {
    const done = await run(async () => {
      await action();
      await load();
    }, notice);
    if (done) onChanged();
    return done;
  };

  if (!overview) return <PageHead title="Admin">Loading…</PageHead>;
  const profiles = overview.profiles.filter((profile) => profile.displayName.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <>
      <PageHead title="Admin">Review reports, verify performers and hide pages or videos.</PageHead>
      <h2>Open reports ({overview.reports.length})</h2>
      <div className="sw-stack">
        {overview.reports.map((report) => (
          <article className="sw-card sw-pad" key={report.id}>
            <span className="sw-tag">{report.reason}</span>
            <h3>{report.profile.displayName} · {label(report.kind)}</h3>
            <span className="sw-muted">{report.video ? `Video: ${report.video.title}` : 'The whole page'} · from {report.reportedBy} on {new Date(report.createdAt).toLocaleDateString('en-IN')}</span>
            {report.details && <p>{report.details}</p>}
            <ProfileControls kind={report.kind} profile={report.profile} busy={busy} change={change} />
            <div className="sw-row">
              <button type="button" className="live-primary" disabled={busy} onClick={() => change(() => liveApi.adminResolveReport(report.id), 'Report closed.')}>Close report</button>
            </div>
          </article>
        ))}
      </div>
      {!overview.reports.length && <Empty title="No open reports" />}

      <h2>Published pages ({overview.profiles.length})</h2>
      <div className="sw-search">
        <input className="grow" aria-label="Find a page by name" placeholder="Find by name" value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>
      <div className="sw-stack">
        {profiles.map((profile) => (
          <article className="sw-card sw-pad" key={profile.id}>
            <h3>{profile.displayName}{profile.verifiedAt ? ' ✓' : ''}</h3>
            <span className="sw-muted">{[label(profile.kind), profile.city, profile.hiddenAt ? 'Hidden' : profile.verifiedAt ? 'Verified' : 'Not verified'].filter(Boolean).join(' · ')}</span>
            <ProfileControls kind={profile.kind} profile={profile} busy={busy} change={change} />
          </article>
        ))}
      </div>
      {!profiles.length && <Empty title="No pages match" />}
    </>
  );
}
