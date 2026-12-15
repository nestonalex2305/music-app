import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { liveApi, type ArtistProfile } from './liveApi';
import { assetUrl, Empty, GENRES, isVideoFile, Photo } from './ui';

const STORAGE_KEY = 'softwave-interests';

const LANGUAGES = ['Tamil', 'Telugu', 'Hindi'];

/** The collections with recorded singing are listed ahead of the other sample artists. */
const singingFirst = (artist: ArtistProfile) => (artist.slug.startsWith('sample-voices-') ? 0 : 1);

const savedInterests = (): string[] => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(value) ? [...LANGUAGES, ...GENRES].filter((item) => value.includes(item)) : [];
  } catch {
    return [];
  }
};

type Props = {
  artists: ArtistProfile[];
  onOpenProfile: (id: string) => void;
  onViewAll: () => void;
};

/** Pick what you like, pick a matching artist, watch them perform. */
export default function HomePicks({ artists, onOpenProfile, onViewAll }: Props) {
  const [interests, setInterests] = useState(savedInterests);
  const [chosenId, setChosenId] = useState('');
  const [detail, setDetail] = useState<ArtistProfile | null>(null);
  const [error, setError] = useState('');
  const player = useRef<HTMLDivElement>(null);

  // Choices within a row widen the list; the two rows narrow each other.
  const picked = (options: string[], values: string[]) => {
    const wanted = options.filter((option) => interests.includes(option));
    return !wanted.length || wanted.some((option) => values.includes(option));
  };
  const matches = artists
    .filter((artist) => picked(LANGUAGES, artist.languages) && picked(GENRES, artist.genres))
    .sort((a, b) => singingFirst(a) - singingFirst(b));
  const chosen = matches.find((artist) => artist.id === chosenId);
  const shown = chosen && detail?.id === chosen.id ? detail : null;
  const videos = (shown?.performances ?? []).filter((item) => isVideoFile(item.mediaAsset?.publicUrl ?? ''));

  useEffect(() => {
    if (!chosenId) return;
    let active = true;
    setError('');
    liveApi.profile('artist', chosenId).then((result) => {
      if (active) setDetail(result.profile as ArtistProfile);
    }).catch((requestError: unknown) => {
      if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load the video.');
    });
    return () => { active = false; };
  }, [chosenId]);

  useEffect(() => {
    if (shown) player.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [shown]);

  const toggle = (genre: string) => {
    const next = interests.includes(genre) ? interests.filter((item) => item !== genre) : [...interests, genre];
    setInterests(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Private browsing may refuse storage; the choice still works for this visit.
    }
  };

  const clear = () => {
    setInterests([]);
    try {
      localStorage.setItem(STORAGE_KEY, '[]');
    } catch {
      // Private browsing may refuse storage.
    }
  };

  const pauseOthers = (event: SyntheticEvent<HTMLVideoElement>) => {
    player.current?.querySelectorAll('video').forEach((video) => {
      if (video !== event.currentTarget) video.pause();
    });
  };

  if (!artists.length) return null;

  return (
    <>
      <section aria-labelledby="sw-picks-title">
        <h2 id="sw-picks-title">Find your kind of music</h2>
        <p className="sw-hint">Choose a language or style to personalise your discovery.</p>
        <div className="sw-row" role="group" aria-label="Languages and styles">
          <button type="button" className={`sw-chip ${interests.length ? '' : 'on'}`} aria-pressed={!interests.length} onClick={clear}>All</button>
          {[...LANGUAGES, ...GENRES].map((option) => (
            <button type="button" key={option} className={`sw-chip ${interests.includes(option) ? 'on' : ''}`} aria-pressed={interests.includes(option)} onClick={() => toggle(option)}>
              {option}
            </button>
          ))}
        </div>
      </section>
      <section aria-labelledby="sw-artists-title">
        <div className="sw-section-head">
          <div>
            <h2 id="sw-artists-title">Artists picked for you</h2>
            <p className="sw-hint">A few voices and performers worth discovering. Choose one to watch.</p>
          </div>
          <button type="button" className="live-link" onClick={onViewAll}>View all artists →</button>
        </div>
      {matches.length ? (
        <div className="sw-people sw-cards">
          {matches.slice(0, 6).map((artist) => (
            <button type="button" className={`sw-person ${artist.id === chosen?.id ? 'on' : ''}`} aria-pressed={artist.id === chosen?.id} key={artist.id} onClick={() => setChosenId(artist.id)}>
              <Photo className="sw-round" src={artist.imageUrl} name={artist.displayName} />
              <strong>{artist.displayName}</strong>
              <small>{artist.city}</small>
              <span className="sw-genre">{artist.genres.join(' · ')}</span>
            </button>
          ))}
        </div>
      ) : <Empty title="No artists for these interests yet"><p>Try another one.</p></Empty>}
      {chosen && (
        <div className="sw-card sw-player" ref={player} aria-live="polite">
          {error ? <p className="sw-pad">{error}</p> : !shown ? <p className="sw-pad">Loading {chosen.displayName}…</p> : (
            <>
              {videos.length ? videos.map((item, index) => (
                <div key={item.id}>
                  <video className="sw-video" controls autoPlay={index === 0} preload={index === 0 ? 'auto' : 'metadata'} playsInline onPlay={pauseOthers} src={assetUrl(item.mediaAsset!.publicUrl!)}>Your browser cannot play this video.</video>
                  <h3 className="sw-pad">{shown.displayName} · {item.title}</h3>
                </div>
              )) : <p className="sw-pad">{shown.displayName} has no performance video yet.</p>}
              <div className="sw-pad">
                <button type="button" className="live-secondary" onClick={() => onOpenProfile(shown.id)}>View full profile</button>
              </div>
            </>
          )}
        </div>
      )}
      </section>
    </>
  );
}
