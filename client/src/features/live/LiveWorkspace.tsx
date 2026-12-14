import { useEffect, useMemo, useState, type FormEvent } from 'react';
import './live.css';
import AdminPanel from './AdminPanel';
import Bookings from './Bookings';
import Discover, { type Filters } from './Discover';
import HomePicks from './HomePicks';
import ManagedProfilesPanel from './ManagedProfilesPanel';
import ProfilePage from './ProfilePage';
import Studio from './Studio';
import {
  liveApi,
  type ArtistProfile,
  type Booking,
  type LiveUser,
  type OrchestraProfile,
  type ProfileKind,
  type Track,
} from './liveApi';
import { Brand, Empty, PageHead, Photo, type ProfileRef } from './ui';

type Area = 'home' | 'artists' | 'events' | 'fans';
type SavedTrack = { track: Track & { release: { title: string; artistProfile: ArtistProfile } } };

const AREAS: Record<Exclude<Area, 'home'>, { label: string; pages: Array<[string, string]> }> = {
  artists: { label: 'Artists', pages: [['studio', 'My studio'], ['enquiries', 'Enquiries'], ['manage', 'Profiles & content']] },
  events: { label: 'Events', pages: [['find', 'Find performers'], ['bookings', 'My bookings']] },
  fans: { label: 'Fans', pages: [['discover', 'Discover'], ['library', 'Library']] },
};

const HOME_CARDS: Array<[Exclude<Area, 'home'>, string, string]> = [
  ['artists', 'Build your identity', 'Profiles, portfolios, performance videos, bookings and your audience.'],
  ['events', 'Book live music', 'Find orchestras, compare them, request quotes and confirm a date.'],
  ['fans', 'Follow and listen', 'Discover artists, follow them and save your favourites.'],
];

const NO_FILTERS: Filters = { q: '', city: '', genre: '' };

export default function LiveWorkspace({ onOpenDemo }: { onOpenDemo: () => void }) {
  const [user, setUser] = useState<LiveUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [area, setArea] = useState<Area>('home');
  const [page, setPage] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [artists, setArtists] = useState<ArtistProfile[]>([]);
  const [orchestras, setOrchestras] = useState<OrchestraProfile[]>([]);
  const [myArtists, setMyArtists] = useState<ArtistProfile[]>([]);
  const [myOrchestras, setMyOrchestras] = useState<OrchestraProfile[]>([]);
  const [availability, setAvailability] = useState<Record<string, Array<{ date: string; kind: string }>>>({});
  const [follows, setFollows] = useState<{ artists: ArtistProfile[]; orchestras: OrchestraProfile[] }>({ artists: [], orchestras: [] });
  const [shortlist, setShortlist] = useState<OrchestraProfile[]>([]);
  const [savedTracks, setSavedTracks] = useState<SavedTrack[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selected, setSelected] = useState<ProfileRef | null>(null);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [studioId, setStudioId] = useState('');
  const [inviteRequired, setInviteRequired] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);

  useEffect(() => {
    // If this fails the server still enforces the code, and sign-up shows its error.
    liveApi.authConfig().then((config) => setInviteRequired(config.inviteRequired)).catch(() => undefined);
  }, []);

  useEffect(() => {
    let active = true;
    liveApi.me().then(({ user: sessionUser }) => {
      if (active) setUser(sessionUser);
    }).catch((requestError: unknown) => {
      if (active && requestError instanceof Error && !requestError.message.includes('Sign in')) setError(requestError.message);
    }).finally(() => {
      if (active) setAuthReady(true);
    });
    return () => { active = false; };
  }, []);

  // Visitors browse published profiles without an account.
  useEffect(() => {
    if (!authReady || user) return;
    let active = true;
    liveApi.profiles(filters).then((directory) => {
      if (!active) return;
      setArtists(directory.artists);
      setOrchestras(directory.orchestras);
    }).catch((requestError: unknown) => {
      if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load performers.');
    });
    return () => { active = false; };
  }, [authReady, user, filters]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([
      liveApi.profiles(filters),
      liveApi.myProfiles(),
      liveApi.follows(),
      liveApi.shortlist(),
      liveApi.savedTracks(),
      liveApi.bookings(),
    ]).then(([directory, mine, followed, shortlists, saved, current]) => {
      if (!active) return;
      setArtists(directory.artists);
      setOrchestras(directory.orchestras);
      setMyArtists(mine.artists);
      setMyOrchestras(mine.orchestras);
      setFollows(followed);
      setShortlist(shortlists.orchestras);
      setSavedTracks(saved.savedTracks);
      setBookings(current.bookings);
    }).catch((requestError: unknown) => {
      if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load your workspace.');
    });
    return () => { active = false; };
  }, [user, refreshKey, filters]);

  useEffect(() => {
    if (!user || !myOrchestras.length) return;
    let active = true;
    Promise.all(myOrchestras.filter((profile) => profile.isPublished).map(async (profile) => {
      const result = await liveApi.availability(profile.id);
      return [profile.id, result.slots] as const;
    })).then((entries) => {
      if (active) setAvailability(Object.fromEntries(entries));
    }).catch((requestError: unknown) => {
      if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load availability.');
    });
    return () => { active = false; };
  }, [user, myOrchestras]);

  const myProfiles = useMemo<ProfileRef[]>(() => [
    ...myOrchestras.map((profile) => ({ kind: 'orchestra' as const, profile })),
    ...myArtists.map((profile) => ({ kind: 'artist' as const, profile })),
  ], [myArtists, myOrchestras]);

  const run = async (action: () => Promise<unknown>, message = ''): Promise<boolean> => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(message);
      return true;
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'The request could not be completed.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  /** Runs a change and reloads the workspace. */
  const act = (action: () => Promise<unknown>, message = '') => run(async () => {
    await action();
    setRefreshKey((current) => current + 1);
  }, message);

  const openSignIn = () => {
    setError('');
    setNotice('');
    setAuthMode('login');
    setShowAuth(true);
    window.scrollTo(0, 0);
  };

  /** Gives a visitor a guest account the first time something needs one, with nothing to fill in. */
  const ensureAccount = async (): Promise<boolean> => Boolean(user) || run(async () => {
    setUser((await liveApi.guest()).user);
  });

  const show = (nextArea: Area, nextPage = nextArea === 'home' ? '' : AREAS[nextArea].pages[0][0]) => {
    setArea(nextArea);
    setPage(nextPage);
    setAdminOpen(false);
    setSelected(null);
    setFilters(NO_FILTERS);
    setError('');
    setNotice('');
    window.scrollTo(0, 0);
  };

  const go = (nextArea: Area, nextPage = nextArea === 'home' ? '' : AREAS[nextArea].pages[0][0]) => {
    // The studio, bookings and library are stored against an account.
    const needsAccount = nextArea === 'artists' || nextPage === 'bookings' || nextPage === 'library';
    if (!needsAccount) return show(nextArea, nextPage);
    void ensureAccount().then((ready) => { if (ready) show(nextArea, nextPage); });
  };

  const openProfile = (kind: ProfileKind, id: string) => run(async () => {
    setSelected(await liveApi.profile(kind, id));
    window.scrollTo(0, 0);
  });

  const reloadSelected = async (kind: ProfileKind, id: string) => {
    if (selected?.profile.id === id) setSelected(await liveApi.profile(kind, id));
  };

  const handleAuth = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    void run(async () => {
      const result = authMode === 'register'
        ? await liveApi.register({ displayName: data.displayName, email: data.email, password: data.password, inviteCode: data.inviteCode })
        : await liveApi.login({ email: data.email, password: data.password });
      // Stay on the page the visitor was viewing.
      setShowAuth(false);
      setStudioId('');
      setUser(result.user);
    });
  };

  const signOut = () => run(async () => {
    await liveApi.logout();
    setAdminOpen(false);
    setArea('home');
    setPage('');
    setSelected(null);
    setFilters(NO_FILTERS);
    setStudioId('');
    setMyArtists([]);
    setMyOrchestras([]);
    setAvailability({});
    setFollows({ artists: [], orchestras: [] });
    setShortlist([]);
    setSavedTracks([]);
    setBookings([]);
    setUser(null);
  });

  if (!authReady) return <main className="sw live-auth-screen">Loading Softwave…</main>;

  const isGuest = !user || user.email.endsWith('@guest.softwave.invalid');

  if (showAuth) {
    return (
      <main className="sw live-auth-screen">
        <section className="live-auth-card">
          <div className="sw-brand"><Brand /></div>
          <h1>{authMode === 'register' ? 'Create your account' : 'Welcome back'}</h1>
          <p>One platform. Every artist. Every performance. Every fan.</p>
          <form className="live-form single" onSubmit={handleAuth}>
            {authMode === 'register' && <label>Your name<input name="displayName" autoComplete="name" required maxLength={120} /></label>}
            <label>Email<input name="email" type="email" autoComplete="email" required maxLength={320} /></label>
            <label>Password<input name="password" type="password" autoComplete={authMode === 'register' ? 'new-password' : 'current-password'} minLength={authMode === 'register' ? 12 : undefined} required />{authMode === 'register' && <small>Use at least 12 characters.</small>}</label>
            {authMode === 'register' && inviteRequired && <label>Invite code<input name="inviteCode" required maxLength={100} autoComplete="off" /></label>}
            <button className="live-primary" disabled={busy}>{busy ? 'Please wait…' : authMode === 'register' ? 'Create account' : 'Sign in'}</button>
          </form>
          <button className="live-link" type="button" onClick={() => { setError(''); setAuthMode(authMode === 'register' ? 'login' : 'register'); }}>{authMode === 'register' ? 'Already have an account? Sign in' : 'New to Softwave? Create an account'}</button>
          <button className="live-link" type="button" onClick={() => { setError(''); setShowAuth(false); }}>Continue without signing in</button>
          <p className="live-note">Preview version. There is no password reset yet.</p>
          {error && <p className="live-alert error" role="alert">{error}</p>}
        </section>
      </main>
    );
  }

  const followedIds = new Set([...follows.artists, ...follows.orchestras].map((profile) => profile.id));
  const shortlistedIds = new Set(shortlist.map((profile) => profile.id));
  const savedTrackIds = new Set(savedTracks.map((saved) => saved.track.id));
  const ownIds = new Set(myProfiles.map((item) => item.profile.id));
  const ownOrchestraIds = new Set(myOrchestras.map((profile) => profile.id));
  const followed: ProfileRef[] = [
    ...follows.artists.map((profile) => ({ kind: 'artist' as const, profile })),
    ...follows.orchestras.map((profile) => ({ kind: 'orchestra' as const, profile })),
  ];

  const toggleFollow = async (kind: ProfileKind, id: string) => {
    if (!await ensureAccount()) return;
    await act(async () => {
      await liveApi.follow(kind, id, !followedIds.has(id));
      await reloadSelected(kind, id);
    });
  };
  const toggleShortlist = async (id: string) => {
    if (!await ensureAccount()) return;
    await act(() => liveApi.setShortlist(id, shortlistedIds.has(id)));
  };
  const toggleSave = async (trackId: string) => {
    if (!await ensureAccount()) return;
    await act(() => liveApi.saveTrack(trackId, !savedTrackIds.has(trackId)));
  };

  const discover = (title: string, kinds: ProfileKind[]) => (
    <Discover key={area} title={title} kinds={kinds} artists={artists} orchestras={orchestras} filters={filters} onFilter={setFilters}
      shortlist={shortlist} ownIds={ownIds} busy={busy} onOpen={openProfile} onShortlist={toggleShortlist} />
  );

  const library = () => (
    <>
      <PageHead title="Your library">Follows and saved tracks are attached to your account.</PageHead>
      <h2>Following</h2>
      {followed.length ? (
        <div className="sw-people">
          {followed.map(({ kind, profile }) => (
            <button type="button" className="sw-person" key={profile.id} onClick={() => openProfile(kind, profile.id)}>
              <Photo className="sw-round" src={profile.imageUrl || profile.coverUrl} name={profile.displayName} />
              <strong>{profile.displayName}</strong>
              <small>{kind === 'artist' ? 'Artist' : 'Orchestra'} · {profile.city}</small>
            </button>
          ))}
        </div>
      ) : <Empty title="Not following anyone yet"><button type="button" className="live-primary" onClick={() => go('fans')}>Discover artists</button></Empty>}
      <h2>Saved tracks</h2>
      {savedTracks.length ? (
        <div className="sw-card sw-pad">
          {savedTracks.map(({ track }) => (
            <div className="live-track" key={track.id}>
              <span><strong>{track.title}</strong> · {track.release.artistProfile.displayName}</span>
              <button type="button" className="live-quiet" disabled={busy} onClick={() => act(() => liveApi.saveTrack(track.id, false))}>Remove</button>
            </div>
          ))}
        </div>
      ) : <Empty title="Nothing saved yet"><p>Save tracks from an artist page.</p></Empty>}
    </>
  );

  const isAdmin = Boolean(user?.roles.includes('ADMIN'));

  const content = () => {
    if (adminOpen && isAdmin) return <AdminPanel busy={busy} run={run} onChanged={() => setRefreshKey((current) => current + 1)} />;

    if (selected) {
      const { kind, profile } = selected;
      return (
        <ProfilePage selected={selected} own={ownIds.has(profile.id)} following={followedIds.has(profile.id)} shortlisted={shortlistedIds.has(profile.id)}
          savedTrackIds={savedTrackIds} busy={busy} onBack={() => setSelected(null)}
          onFollow={() => toggleFollow(kind, profile.id)} onShortlist={() => toggleShortlist(profile.id)}
          onSave={toggleSave}
          onReport={async (body) => {
            if (!await ensureAccount()) return false;
            return run(() => liveApi.report(kind, profile.id, body), 'Report sent. The Softwave team will review it.');
          }}
          onEnquire={async (body) => {
            if (!await ensureAccount()) return;
            if (await act(() => liveApi.createBooking(profile.id, body))) {
              show('events', 'bookings');
              setNotice('Enquiry sent. It does not reserve the date.');
            }
          }} />
      );
    }

    if (area === 'home') {
      return (
        <>
          <PageHead title="One platform. Every artist. Every performance. Every fan.">Pick what you like and watch artists perform. No sign-up needed.</PageHead>
          <HomePicks artists={artists} onOpenProfile={(id) => openProfile('artist', id)} />
          <h2>Explore Softwave</h2>
          <div className="sw-grid">
            {HOME_CARDS.map(([key, tag, text]) => (
              <article className="sw-card" key={key}>
                {key === 'fans' ? <Photo className="sw-wide" src="samples/home-fans.jpg" name={AREAS[key].label} /> : (
                  <div className="sw-collage">
                    {['', '-singer', '-western'].map((part) => <Photo key={part} src={`samples/home-${key}${part}.jpg`} name={part ? '' : AREAS[key].label} />)}
                  </div>
                )}
                <div className="sw-pad">
                  <span className="sw-tag">{tag}</span>
                  <h2>Softwave {AREAS[key].label}</h2>
                  <p>{text}</p>
                  <button type="button" className="live-primary" onClick={() => go(key)}>Open {AREAS[key].label}</button>
                </div>
              </article>
            ))}
          </div>
        </>
      );
    }

    if (area === 'artists') {
      if (page === 'enquiries') return <Bookings asCustomer={false} bookings={bookings.filter((booking) => ownOrchestraIds.has(booking.orchestraProfile.id))} busy={busy} act={act} />;
      if (page === 'manage') return <ManagedProfilesPanel profiles={myProfiles} availability={availability} busy={busy} act={act} />;
      return (
        <Studio profiles={myProfiles} activeId={studioId} onSelect={setStudioId} bookings={bookings}
          onManage={() => go('artists', 'manage')} onEnquiries={() => go('artists', 'enquiries')}
          onView={(item) => openProfile(item.kind, item.profile.id)} />
      );
    }

    if (area === 'events') {
      if (page === 'bookings') return <Bookings asCustomer bookings={bookings.filter((booking) => booking.customerId === user?.id)} busy={busy} act={act} />;
      return discover('Find music for your function', ['orchestra']);
    }

    return page === 'library' ? library() : discover('Discover artists', ['artist', 'orchestra']);
  };

  return (
    <div className="sw live-shell">
      <header className="sw-header">
        <button type="button" className="sw-brand" onClick={() => go('home')} aria-label="Softwave home"><Brand /></button>
        {area !== 'home' && (
          <>
            <nav aria-label="Experience">
              {(Object.keys(AREAS) as Array<keyof typeof AREAS>).map((key) => (
                <button type="button" key={key} className={area === key ? 'on' : ''} onClick={() => go(key)}>{AREAS[key].label}</button>
              ))}
            </nav>
            <nav aria-label={`${AREAS[area].label} pages`}>
              {AREAS[area].pages.map(([key, label]) => (
                <button type="button" key={key} className={page === key && !selected ? 'on' : ''} onClick={() => go(area, key)}>{label}</button>
              ))}
            </nav>
          </>
        )}
        <div className="sw-account">
          {user && !isGuest ? (
            <>
              <span>{user.displayName}</span>
              <button type="button" className="live-quiet" onClick={signOut}>Sign out</button>
            </>
          ) : <button type="button" className="live-quiet" onClick={openSignIn}>Sign in</button>}
          {isAdmin && <button type="button" className="live-quiet" aria-pressed={adminOpen} onClick={() => { setSelected(null); setError(''); setNotice(''); setAdminOpen(true); }}>Admin</button>}
          <button type="button" className="live-quiet" onClick={onOpenDemo}>Demo</button>
        </div>
      </header>
      <main className="sw-main">
        {error && <div className="live-alert error" role="alert">{error}</div>}
        {notice && <output className="live-alert success">{notice}</output>}
        {content()}
      </main>
      <footer className="live-footer">Softwave preview · no payments or streaming yet. <a href={`${import.meta.env.BASE_URL}samples/credits.html`} target="_blank" rel="noreferrer">Photo credits</a></footer>
    </div>
  );
}
