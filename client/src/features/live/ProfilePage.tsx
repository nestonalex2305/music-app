import type { FormEvent } from 'react';
import { REPORT_REASONS, type ArtistProfile, type Performance } from './liveApi';
import { asOrchestra, assetUrl, Empty, formatMoney, isVideoFile, Photo, type ProfileRef } from './ui';

type Props = {
  selected: ProfileRef;
  own: boolean;
  following: boolean;
  shortlisted: boolean;
  savedTrackIds: Set<string>;
  busy: boolean;
  onBack: () => void;
  onFollow: () => void;
  onShortlist: () => void;
  onSave: (trackId: string) => void;
  onEnquire: (body: Record<string, unknown>) => void;
  /** True for visitors and guests, who must create an account before sending an enquiry. */
  needsAccount: boolean;
  onAccount: (mode: 'login' | 'register') => void;
  /** Resolves to true once the report is sent. */
  onReport: (body: { reason: string; details: string; performanceId?: string }) => Promise<boolean>;
};

function PerformanceCard({ performance }: { performance: Performance }) {
  const link = performance.mediaAsset?.publicUrl;
  const url = link ? assetUrl(link) : '';
  return (
    <article className="sw-card">
      {url && isVideoFile(url) && <video className="sw-video" controls preload="none" src={url}>Your browser cannot play this video.</video>}
      <div className="sw-pad">
        <h3>{performance.title}</h3>
        <span className="sw-muted">{[performance.genre, 'Live performance'].filter(Boolean).join(' · ')}</span>
        {performance.description && <p>{performance.description}</p>}
        {url && <a className="live-link" href={url} target="_blank" rel="noreferrer">Open original ↗</a>}
      </div>
    </article>
  );
}

export default function ProfilePage(props: Props) {
  const { kind, profile } = props.selected;
  const orchestra = kind === 'orchestra' ? asOrchestra(profile) : null;
  const releases = kind === 'artist' ? (profile as ArtistProfile).releases ?? [] : [];
  const performances = profile.performances ?? [];
  const followerCount = profile._count?.followers ?? 0;

  const enquire = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    props.onEnquire({
      ...data,
      guestCount: Number(data.guestCount),
      durationMinutes: data.durationMinutes ? Number(data.durationMinutes) : null,
      budgetMinor: data.budget ? Math.round(Number(data.budget) * 100) : null,
    });
  };

  const report = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (await props.onReport({ reason: data.reason, details: data.details, performanceId: data.performanceId || undefined })) {
      form.reset();
      form.closest('details')?.removeAttribute('open');
    }
  };

  return (
    <>
      <button type="button" className="live-link sw-back" onClick={props.onBack}>← Back</button>
      <div className="sw-cover">
        <Photo className="sw-cover-image" src={profile.coverUrl || profile.imageUrl} />
        <div>
          <span className="sw-tag">{[orchestra ? 'Orchestra' : 'Artist', profile.city].filter(Boolean).join(' · ')}</span>
          <h1>{profile.displayName}</h1>
          {profile.headline && <p>{profile.headline}</p>}
          <div className="sw-row">
            {orchestra && !props.own && !orchestra.isSample && <a className="live-primary" href="#enquiry">Book for an event</a>}
            {!props.own && <button type="button" className="live-secondary" aria-pressed={props.following} disabled={props.busy} onClick={props.onFollow}>{props.following ? 'Following ✓' : 'Follow'}</button>}
            {orchestra && !props.own && <button type="button" className="live-secondary" aria-pressed={props.shortlisted} disabled={props.busy} onClick={props.onShortlist}>{props.shortlisted ? 'In comparison ✓' : 'Compare'}</button>}
            <span className="sw-muted">{followerCount} followers · {profile.verifiedAt ? 'Verified ✓' : 'Not verified'}{props.own ? ' · This is your page' : ''}</span>
          </div>
        </div>
      </div>

      <div className="sw-two">
        <section>
          <h2>Watch</h2>
          {performances.length
            ? <div className="sw-stack">{performances.map((performance) => <PerformanceCard key={performance.id} performance={performance} />)}</div>
            : <Empty title="No performance videos yet" />}
        </section>
        <section>
          <h2>About</h2>
          <div className="sw-card sw-pad">
            <p>{profile.bio || 'Biography coming soon.'}</p>
            <p><strong>Genres:</strong> {profile.genres.join(', ') || 'Not listed'}</p>
            <p><strong>Languages:</strong> {profile.languages.join(', ') || 'Not listed'}</p>
            {orchestra && <>
              <p><strong>Ensemble:</strong> {orchestra.ensembleSize || 'Not listed'}</p>
              <p><strong>Travels:</strong> {orchestra.travelArea || 'Not listed'}</p>
              <div className="sw-price">From {formatMoney(orchestra.startingPriceMinor, orchestra.currency)}</div>
            </>}
          </div>
        </section>
      </div>

      {kind === 'artist' && (
        <section>
          <h2>Releases</h2>
          {releases.length ? releases.map((release) => (
            <div className="sw-card sw-pad sw-release" key={release.id}>
              <h3>{release.title}</h3>
              {release.tracks.map((track) => (
                <div className="live-track" key={track.id}>
                  <span>{track.title}</span>
                  {track.audioUrl && <audio controls preload="none" src={assetUrl(track.audioUrl)} aria-label={`Play ${track.title}`} />}
                  <button type="button" className="live-secondary" aria-pressed={props.savedTrackIds.has(track.id)} disabled={props.busy} onClick={() => props.onSave(track.id)}>
                    {props.savedTrackIds.has(track.id) ? 'Saved ✓' : 'Save'}
                  </button>
                </div>
              ))}
              {!release.tracks.some((track) => track.audioUrl) && <p>No audio has been added to this release yet.</p>}
            </div>
          )) : <Empty title="No published releases yet" />}
        </section>
      )}

      {orchestra?.isSample && <p className="live-alert">This is a sample profile that shows how a page looks. It cannot be booked.</p>}

      {orchestra && !props.own && !orchestra.isSample && (
        <section id="enquiry">
          <h2>Send a booking enquiry</h2>
          <p className="live-note">An enquiry does not reserve the date. A booking is confirmed only after you accept a quote and the orchestra confirms.</p>
          {props.needsAccount ? (
            <div className="sw-card sw-pad">
              <p>Create a free account to send an enquiry, so the orchestra's reply can reach you.</p>
              <button type="button" className="live-primary" onClick={() => props.onAccount('register')}>Create an account</button>{' '}
              <button type="button" className="live-quiet" onClick={() => props.onAccount('login')}>Sign in</button>
            </div>
          ) : (
          <form className="sw-card sw-pad live-form" onSubmit={enquire}>
            <label>Your name<input name="contactName" required maxLength={120} /></label>
            <label>Contact phone<input name="customerPhone" type="tel" required maxLength={40} /></label>
            <label>Function type<select name="eventType">{['Wedding', 'Reception', 'Engagement', 'Birthday', 'Anniversary', 'Housewarming', 'Other'].map((type) => <option key={type}>{type}</option>)}</select></label>
            <label>Event date<input name="eventDate" type="date" required min={new Date().toISOString().slice(0, 10)} /></label>
            <label>Event city<input name="city" required maxLength={120} /></label>
            <label>Expected guests<input name="guestCount" type="number" min="1" required /></label>
            <label>Music preference<input name="musicPreference" maxLength={300} placeholder="Folk, melody, languages…" /></label>
            <label>Duration<select name="durationMinutes"><option value="">Not sure yet</option><option value="60">1 hour</option><option value="120">2 hours</option><option value="180">3 hours</option><option value="240">4 hours</option></select></label>
            <label>Budget (₹, optional)<input name="budget" type="number" min="0" /></label>
            <label className="wide">Event notes<textarea name="notes" maxLength={3000} /></label>
            <p className="wide live-note">The orchestra sees your name, phone number and email address. <a href={`${import.meta.env.BASE_URL}privacy.html`} target="_blank" rel="noreferrer">Privacy notice</a></p>
            <button className="live-primary" disabled={props.busy}>Send enquiry</button>
          </form>
          )}
        </section>
      )}

      {!props.own && (
        <details className="live-editor sw-report" key={profile.id}>
          <summary>Report this page</summary>
          <form className="sw-card sw-pad live-form" onSubmit={report}>
            <label>Reason<select name="reason">{REPORT_REASONS.map((reason) => <option key={reason}>{reason}</option>)}</select></label>
            <label>About<select name="performanceId"><option value="">The whole page</option>{performances.map((performance) => <option key={performance.id} value={performance.id}>Video: {performance.title}</option>)}</select></label>
            <label className="wide">What is wrong?<textarea name="details" maxLength={1000} /></label>
            <button className="live-secondary" disabled={props.busy}>Send report</button>
          </form>
        </details>
      )}
    </>
  );
}
