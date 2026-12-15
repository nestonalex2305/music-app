import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { liveApi, type ArtistProfile, type ProfileKind } from './liveApi';
import { asOrchestra, assetUrl, Empty, PageHead, splitList, type ProfileRef } from './ui';

type Props = {
  profiles: ProfileRef[];
  availability: Record<string, Array<{ date: string; kind: string }>>;
  busy: boolean;
  /** Runs a request, reloads data and resolves to true when it succeeded. */
  act: (action: () => Promise<unknown>, notice: string) => Promise<boolean>;
};

const values = (form: HTMLFormElement) => Object.fromEntries(new FormData(form)) as Record<string, string>;

function identityBody(data: Record<string, string>, kind: ProfileKind) {
  return {
    displayName: data.displayName,
    bio: data.bio,
    city: data.city,
    country: data.country,
    genres: splitList(data.genres),
    languages: splitList(data.languages),
    ...(kind === 'orchestra' ? {
      travelArea: data.travelArea,
      ensembleSize: data.ensembleSize,
      startingPriceMinor: data.startingPrice ? Math.round(Number(data.startingPrice) * 100) : null,
    } : {}),
  };
}

function IdentityFields({ item, orchestraFields }: { item?: ProfileRef; orchestraFields: boolean }) {
  const profile = item?.profile;
  const orchestra = item?.kind === 'orchestra' ? asOrchestra(item.profile) : null;
  return (
    <>
      <label>Name<input name="displayName" required maxLength={160} defaultValue={profile?.displayName} /></label>
      <label>City<input name="city" maxLength={120} defaultValue={profile?.city} /></label>
      <label>Country<input name="country" maxLength={80} defaultValue={profile?.country ?? 'India'} /></label>
      <label>Genres (comma-separated)<input name="genres" defaultValue={profile?.genres.join(', ')} /></label>
      <label>Languages (comma-separated)<input name="languages" defaultValue={profile?.languages.join(', ')} /></label>
      {orchestraFields && <>
        <label>Travel area<input name="travelArea" maxLength={500} defaultValue={orchestra?.travelArea} /></label>
        <label>Ensemble size<input name="ensembleSize" maxLength={120} defaultValue={orchestra?.ensembleSize} /></label>
        <label>Starting price (₹)<input name="startingPrice" type="number" min="0" step="0.01" defaultValue={orchestra?.startingPriceMinor == null ? '' : orchestra.startingPriceMinor / 100} /></label>
      </>}
      <label className="wide">Biography<textarea name="bio" maxLength={3000} defaultValue={profile?.bio} /></label>
    </>
  );
}

const PHOTO_TYPES = 'image/jpeg,image/png,image/webp';
const VIDEO_TYPES = 'video/mp4,video/webm';
const AUDIO_TYPES = 'audio/mpeg,audio/mp4,audio/x-m4a,.mp3,.m4a';

export default function ManagedProfilesPanel({ profiles, availability, busy, act }: Props) {
  const [canUpload, setCanUpload] = useState(false);
  useEffect(() => {
    // Without storage, or if this check fails, pasting links still works.
    liveApi.uploadConfig().then((config) => setCanUpload(config.enabled)).catch(() => undefined);
  }, []);

  const uploadPhoto = async (event: ChangeEvent<HTMLInputElement>, kind: ProfileKind, id: string, field: 'imageUrl' | 'coverUrl') => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    await act(async () => liveApi.updateProfile(kind, id, { [field]: await liveApi.upload(kind, id, file) }), 'Photo uploaded.');
    input.value = '';
  };

  const uploadAudio = async (event: ChangeEvent<HTMLInputElement>, artistId: string, trackId: string) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    await act(async () => liveApi.updateTrack(trackId, { audioUrl: await liveApi.upload('artist', artistId, file) }), 'Audio uploaded.');
    input.value = '';
  };

  const submit = async (event: FormEvent<HTMLFormElement>, action: (data: Record<string, string>) => Promise<unknown>, notice: string, reset = true) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (await act(() => action(values(form)), notice) && reset) form.reset();
  };

  const create = (event: FormEvent<HTMLFormElement>) => submit(event, (data) => {
    const kind = data.kind as ProfileKind;
    // Orchestra-only fields may be left empty on the create form.
    const body = identityBody(data, kind) as Parameters<typeof liveApi.createOrchestra>[0];
    return kind === 'artist'
      ? liveApi.createArtist(body)
      : liveApi.createOrchestra(body);
  }, 'Profile created as a private draft.');

  return (
    <>
      <PageHead title="Profiles and content">One account can manage several artist and orchestra identities.</PageHead>

      <details className="sw-card sw-pad live-editor" open={!profiles.length}>
        <summary>Create a new profile</summary>
        <form className="live-form" onSubmit={create}>
          <label>Profile type<select name="kind"><option value="orchestra">Orchestra</option><option value="artist">Individual artist</option></select></label>
          <IdentityFields orchestraFields />
          <p className="wide live-note">Travel area, ensemble size and price apply to orchestras only.</p>
          <button className="live-primary" disabled={busy}>Create profile</button>
        </form>
      </details>

      {!profiles.length && <Empty title="No profiles yet" />}
      <div className="sw-stack">
        {profiles.map((item) => {
          const { kind, profile } = item;
          const releases = kind === 'artist' ? (profile as ArtistProfile).releases ?? [] : [];
          return (
            <article className="sw-card sw-pad" key={profile.id}>
              {profile.hiddenAt && <p className="live-alert error">Hidden by Softwave, so visitors cannot see this page. Reason: {profile.hiddenReason}</p>}
              <div className="live-managed-heading">
                <div>
                  <span className="sw-tag">{kind === 'artist' ? 'Artist' : 'Orchestra'}</span>
                  <h3>{profile.displayName}</h3>
                  <p>{[profile.city, profile.hiddenAt ? 'Hidden' : profile.isPublished ? 'Published' : 'Private draft'].filter(Boolean).join(' · ')}</p>
                </div>
                <button type="button" className="live-secondary" disabled={busy} onClick={() => act(() => liveApi.updateProfile(kind, profile.id, { isPublished: !profile.isPublished }), profile.isPublished ? 'Profile is now private.' : 'Profile published.')}>
                  {profile.isPublished ? 'Unpublish' : 'Publish profile'}
                </button>
              </div>

              <details className="live-editor">
                <summary>Photos and tagline</summary>
                <form className="live-form" onSubmit={(event) => submit(event, (data) => liveApi.updateProfile(kind, profile.id, data), 'Photos and tagline saved.', false)}>
                  <label className="wide">Tagline<input name="headline" maxLength={160} defaultValue={profile.headline} placeholder="Songs of rain, rivers and home" /></label>
                  {canUpload && <label className="wide">Upload profile photo (JPG, PNG or WebP, up to 5 MB)<input type="file" accept={PHOTO_TYPES} disabled={busy} onChange={(event) => uploadPhoto(event, kind, profile.id, 'imageUrl')} /></label>}
                  <label className="wide">Profile photo link (HTTPS)<input key={profile.imageUrl} name="imageUrl" maxLength={2000} defaultValue={profile.imageUrl} placeholder="https://…" /></label>
                  {canUpload && <label className="wide">Upload cover photo (JPG, PNG or WebP, up to 5 MB)<input type="file" accept={PHOTO_TYPES} disabled={busy} onChange={(event) => uploadPhoto(event, kind, profile.id, 'coverUrl')} /></label>}
                  <label className="wide">Cover photo link (HTTPS)<input key={profile.coverUrl} name="coverUrl" maxLength={2000} defaultValue={profile.coverUrl} placeholder="https://…" /></label>
                  <p className="wide live-note">{canUpload ? 'Upload or link only photos you have permission to use.' : 'Paste links to photos you have permission to use. Direct upload is not available yet.'}</p>
                  <button className="live-primary" disabled={busy}>Save</button>
                </form>
              </details>

              <details className="live-editor">
                <summary>Profile details</summary>
                <form className="live-form" onSubmit={(event) => submit(event, (data) => liveApi.updateProfile(kind, profile.id, identityBody(data, kind)), 'Profile changes saved.', false)}>
                  <IdentityFields item={item} orchestraFields={kind === 'orchestra'} />
                  <button className="live-primary" disabled={busy}>Save profile</button>
                </form>
              </details>

              <details className="live-editor">
                <summary>Performance videos ({profile.performances?.length ?? 0})</summary>
                {profile.performances?.map((performance) => (
                  <div className="live-track" key={performance.id}>
                    <span>{performance.title} · {performance.status.toLowerCase()}{performance.hiddenAt ? ' · hidden by Softwave' : ''}</span>
                    <button type="button" className="live-quiet" disabled={busy} onClick={() => act(() => liveApi.updatePerformance(performance.id, { isPublished: performance.status !== 'PUBLISHED' }), 'Performance updated.')}>
                      {performance.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                    </button>
                  </div>
                ))}
                <form className="live-form" onSubmit={(event) => {
                  const file = event.currentTarget.querySelector<HTMLInputElement>('input[type="file"]')?.files?.[0];
                  void submit(event, async (data) => liveApi.addPerformance(kind, profile.id, { title: data.title, genre: data.genre, description: data.description, mediaUrl: file ? await liveApi.upload(kind, profile.id, file) : data.mediaUrl, isPublished: data.publish === 'on' }), 'Performance saved.');
                }}>
                  <label>Title<input name="title" required maxLength={180} /></label>
                  <label>Genre<input name="genre" maxLength={100} /></label>
                  {canUpload && <label className="wide">Upload a video (MP4 or WebM, up to 50 MB)<input type="file" accept={VIDEO_TYPES} disabled={busy} /></label>}
                  <label className="wide">{canUpload ? 'Or a hosted HTTPS video link' : 'Hosted HTTPS video link'}<input name="mediaUrl" type="url" pattern="https://.*" placeholder="https://…" /></label>
                  <label className="wide">Description<textarea name="description" maxLength={2000} /></label>
                  <label className="live-check"><input name="publish" type="checkbox" /> Publish now</label>
                  <button className="live-secondary" disabled={busy}>Add performance</button>
                </form>
              </details>

              {kind === 'artist' && (
                <details className="live-editor">
                  <summary>Releases ({releases.length})</summary>
                  {releases.map((release) => (
                    <div className="live-release" key={release.id}>
                      <div className="live-track">
                        <span><strong>{release.title}</strong> · {release.status.toLowerCase()} · {release.tracks.length} tracks{release.hiddenAt ? ' · hidden by Softwave' : ''}</span>
                        <button type="button" className="live-quiet" disabled={busy} onClick={() => act(() => liveApi.updateRelease(release.id, { isPublished: release.status !== 'PUBLISHED' }), 'Release updated.')}>
                          {release.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                        </button>
                      </div>
                      {release.tracks.map((track) => (
                        <div className="live-track" key={track.id}>
                          <span>{track.title}{track.audioUrl ? '' : ' · no audio yet'}</span>
                          {track.audioUrl && <audio controls preload="none" src={assetUrl(track.audioUrl)} aria-label={`Play ${track.title}`} />}
                          {canUpload && <label className="live-file">{track.audioUrl ? 'Replace audio' : 'Upload audio'}<input type="file" accept={AUDIO_TYPES} disabled={busy} onChange={(event) => uploadAudio(event, profile.id, track.id)} /></label>}
                          <button type="button" className="live-quiet" disabled={busy} onClick={() => { if (window.confirm(`Remove "${track.title}"?`)) void act(() => liveApi.deleteTrack(track.id), 'Track removed.'); }}>Remove track</button>
                        </div>
                      ))}
                      <form className="live-form" onSubmit={(event) => submit(event, async (data) => {
                        const file = (event.currentTarget.elements.namedItem('audio') as HTMLInputElement | null)?.files?.[0];
                        const { track } = await liveApi.addTrack(release.id, { title: data.title });
                        if (file) await liveApi.updateTrack(track.id, { audioUrl: await liveApi.upload('artist', profile.id, file) });
                      }, 'Track added.')}>
                        <label>New track title<input name="title" required maxLength={180} /></label>
                        {canUpload && <label>Song file (MP3 or M4A, up to 20 MB)<input name="audio" type="file" accept={AUDIO_TYPES} /></label>}
                        <button className="live-secondary" disabled={busy}>Add track</button>
                      </form>
                    </div>
                  ))}
                  <form className="live-form" onSubmit={(event) => submit(event, (data) => liveApi.addRelease(profile.id, { title: data.title, tracks: splitList(data.tracks), isPublished: data.publish === 'on' }), 'Release saved.')}>
                    <label>Release title<input name="title" required maxLength={180} /></label>
                    <label>Track titles (comma-separated)<input name="tracks" /></label>
                    <label className="live-check"><input name="publish" type="checkbox" /> Publish now</label>
                    <button className="live-secondary" disabled={busy}>Add release</button>
                  </form>
                </details>
              )}

              {kind === 'orchestra' && (
                <details className="live-editor">
                  <summary>Unavailable dates</summary>
                  {(availability[profile.id] ?? []).filter((slot) => slot.kind === 'UNAVAILABLE').map((slot) => (
                    <div className="live-track" key={slot.date}>
                      <span>{slot.date.slice(0, 10)}</span>
                      <button type="button" className="live-quiet" disabled={busy} onClick={() => act(() => liveApi.clearUnavailable(profile.id, slot.date.slice(0, 10)), 'Unavailable date removed.')}>Remove</button>
                    </div>
                  ))}
                  <form className="live-form" onSubmit={(event) => submit(event, (data) => liveApi.setUnavailable(profile.id, { date: data.date, reason: data.reason }), 'Date marked unavailable.')}>
                    <label>Date<input name="date" type="date" required min={new Date().toISOString().slice(0, 10)} /></label>
                    <label>Reason<input name="reason" maxLength={500} /></label>
                    <button className="live-secondary" disabled={busy}>Save date</button>
                  </form>
                </details>
              )}
            </article>
          );
        })}
      </div>
    </>
  );
}
