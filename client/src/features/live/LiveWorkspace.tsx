import { useEffect, useMemo, useState, type FormEvent } from 'react';
import './live.css';
import AccountPanel from './AccountPanel';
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
  artists: { label: 'Artists', pages: [['list', 'All artists'], ['studio', 'My studio'],['enquiries', 'Enquiries'], ['manage', 'Profiles & content']] },
  events: { label: 'Events', pages: [['find', 'Find performers'], ['bookings', 'My bookings']] },
  fans: { label: 'Fans', pages: [['discover', 'Discover'], ['library', 'Library']] },
};

const HOME_CARDS: Array<[Exclude<Area, 'home'>, string, string]> = [
  ['artists', 'Meet the performers', 'See artists and orchestras, or build your own page with videos and bookings.'],
  ['events', 'Book live music', 'Find orchestras, compare them, request quotes and confirm a date.'],
  ['fans', 'Follow and listen', 'Discover artists, follow them and save your favourites.'],
];

const NO_FILTERS: Filters = { q: '', city: '', genre: '' };

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

const AUTH_TEXT: Record<AuthMode, { title: string; button: string }> = {
  login: { title: 'Welcome back', button: 'Sign in' },
  register: { title: 'Create your account', button: 'Create account' },
  forgot: { title: 'Reset your password', button: 'Email me a reset link' },
  reset: { title: 'Choose a new password', button: 'Save password' },
};

/** Reads the token from a link sent by email, such as "#reset=…". */
function readEmailLink() {
  const match = window.location.hash.match(/^#(verify|reset)=([A-Za-z0-9_-]+)$/);
  return match ? { purpose: match[1], token: match[2] } : null;
}

export default function LiveWorkspace({ onOpenDemo }: { onOpenDemo: () => void }) {
  const [user, setUser] = useState<LiveUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('login');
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
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [showAuth, setShowAuth] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    // If this fails the server still enforces the code, and sign-up shows its error.
    liveApi.authConfig().then((config) => {
      setInviteRequired(config.inviteRequired);
      setEmailEnabled(config.emailEnabled);
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    const openEmailLink = () => {
      const link = readEmailLink();
      if (!link) return;
      // Takes the token out of the address bar and the browser history.
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      setError('');
      setNotice('');
      if (link.purpose === 'reset') {
        setResetToken(link.token);
        setAuthMode('reset');
        setShowAuth(true);
        return;
      }
      liveApi.verifyEmail(link.token).then(async () => {
        setNotice('Your email address is confirmed.');
        const session = await liveApi.me().catch(() => null);
        if (session) setUser(session.user);
      }).catch((requestError: unknown) => {
        setError(requestError instanceof Error ? requestError.message : 'Could not confirm your email address.');
      });
    };
    openEmailLink();
    window.addEventListener('hashchange', openEmailLink);
    return () => window.removeEventListener('hashchange', openEmailLink);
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

  const openSignIn = (mode: AuthMode = 'login') => {
    setError('');
    setNotice('');
    setAuthMode(mode);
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
    setAccountOpen(false);
    setSelected(null);
    setFilters(NO_FILTERS);
    setError('');
    setNotice('');
    window.scrollTo(0, 0);
  };

  const go = (nextArea: Area, nextPage = nextArea === 'home' ? '' : AREAS[nextArea].pages[0][0]) => {
    // The studio, bookings and library are stored against an account.
    const needsAccount = ['studio', 'enquiries', 'manage', 'bookings', 'library'].includes(nextPage);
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
    if (authMode === 'forgot') {
      void run(async () => {
        await liveApi.forgotPassword(data.email);
        setAuthMode('login');
      }, 'If an account exists for that address, a reset link is on its way.');
      return;
    }
    if (authMode === 'reset') {
      void run(async () => {
        const result = await liveApi.resetPassword(resetToken, data.password);
        setShowAuth(false);
        setResetToken('');
        setUser(result.user);
      }, 'Your password is changed and you are signed in.');
      return;
    }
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

  /** Forgets everything that belonged to the signed-in account. */
  const clearSession = () => {
    setAdminOpen(false);
    setAccountOpen(false);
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
  };

  const signOut = () => run(async () => {
    await liveApi.logout();
    clearSession();
  });

  const deleteAccount = (password: string) => run(async () => {
    await liveApi.deleteAccount(password);
    clearSession();
  }, 'Your account is deleted.');

  if (!authReady) return <main className="sw live-auth-screen">Loading Softwave…</main>;

  const isGuest = !user || user.email.endsWith('@guest.softwave.invalid');

  if (showAuth) {
    const switchTo = (mode: AuthMode) => { setError(''); setNotice(''); setAuthMode(mode); };
    const newPassword = authMode === 'register' || authMode === 'reset';
    return (
      <main className="sw live-auth-screen">
        <section className="live-auth-card">
          <div className="sw-brand"><Brand /></div>
          <h1>{AUTH_TEXT[authMode].title}</h1>
          <p>One platform. Every artist. Every performance. Every fan.</p>
          <form className="live-form single" onSubmit={handleAuth} key={authMode}>
            {authMode === 'register' && <label>Your name<input name="displayName" autoComplete="name" required maxLength={120} /></label>}
            {authMode !== 'reset' && <label>Email<input name="email" type="email" autoComplete="email" required maxLength={320} /></label>}
            {authMode !== 'forgot' && <label>{authMode === 'reset' ? 'New password' : 'Password'}<input name="password" type="password" autoComplete={newPassword ? 'new-password' : 'current-password'} minLength={newPassword ? 12 : undefined} required />{newPassword && <small>Use at least 12 characters.</small>}</label>}
            {authMode === 'register' && inviteRequired && <label>Invite code<input name="inviteCode" required maxLength={100} autoComplete="off" /></label>}
            <button className="live-primary" disabled={busy}>{busy ? 'Please wait…' : AUTH_TEXT[authMode].button}</button>
          </form>
          {authMode === 'register' && <p className="live-note">By creating an account you agree to how we use your information, described in the <a href={`${import.meta.env.BASE_URL}privacy.html`} target="_blank" rel="noreferrer">privacy notice</a>.</p>}
          {authMode === 'login' && emailEnabled && <button className="live-link" type="button" onClick={() => switchTo('forgot')}>Forgot your password?</button>}
          <button className="live-link" type="button" onClick={() => switchTo(authMode === 'login' ? 'register' : 'login')}>{authMode === 'login' ? 'New to Softwave? Create an account' : authMode === 'register' ? 'Already have an account? Sign in' : 'Back to sign in'}</button>
          <button className="live-link" type="button" onClick={() => { switchTo('login'); setShowAuth(false); }}>Continue without signing in</button>
          <p className="live-note">{emailEnabled ? 'Preview version.' : 'Preview version. There is no password reset yet.'}</p>
          {error && <p className="live-alert error" role="alert">{error}</p>}
          {notice && <output className="live-alert success">{notice}</output>}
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

    if (accountOpen && user && !isGuest) return <AccountPanel user={user} busy={busy} onDelete={deleteAccount} />;

    if (selected) {
      const { kind, profile } = selected;
      return (
        <ProfilePage selected={selected} own={ownIds.has(profile.id)} following={followedIds.has(profile.id)} shortlisted={shortlistedIds.has(profile.id)}
          savedTrackIds={savedTrackIds} busy={busy} onBack={() => setSelected(null)}
          onFollow={() => toggleFollow(kind, profile.id)} onShortlist={() => toggleShortlist(profile.id)}
          onSave={toggleSave}
          needsAccount={isGuest} onAccount={openSignIn}
          onReport={async (body) => {
            if (!await ensureAccount()) return false;
            return run(() => liveApi.report(kind, profile.id, body), 'Report sent. The Softwave team will review it.');
          }}
          onEnquire={async (body) => {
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
          <section className="sw-hero-card" aria-labelledby="sw-hero-title">
            <Photo className="sw-hero-disc" src="samples/home-artists-singer.jpg" name="" />
            <p className="sw-kicker">Discover · Connect · Experience</p>
            <h1 id="sw-hero-title">One platform. Every artist. Every performance. <em>Every fan.</em></h1>
            <p className="sw-muted">Discover extraordinary voices, find live performers and stay connected to the music you love. No sign-up needed.</p>
            <form className="sw-hero-search" role="search" onSubmit={(event) => {
              event.preventDefault();
              const q = String(new FormData(event.currentTarget).get('q') ?? '').trim();
              show('artists', 'list');
              setFilters({ ...NO_FILTERS, q });
            }}>
              <input name="q" aria-label="Search artists by name" placeholder="Search artists by name" />
              <button type="submit" className="live-primary">Search</button>
            </form>
            <div className="sw-row">
              <button type="button" className="live-secondary" onClick={() => go('artists', 'list')}>Explore artists</button>
              <button type="button" className="live-secondary" onClick={() => go('events')}>Find live music</button>
            </div>
          </section>
          <HomePicks artists={artists} onOpenProfile={(id) => openProfile('artist', id)} />
          <div className="sw-section-head">
            <h2>Explore Softwave</h2>
            <button type="button" className="live-link" onClick={() => go('artists', 'list')}>View all artists →</button>
          </div>
          <div className="sw-grid sw-tiles">
            {HOME_CARDS.map(([key, tag, text]) => (
              <article className="sw-card sw-tile" key={key}>
                <Photo className="sw-tile-photo" src={`samples/home-${key}.jpg`} name={AREAS[key].label} />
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
      if (page === 'list') return discover('Softwave Artists', ['artist', 'orchestra']);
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
        <nav aria-label="Experience">
          {(Object.keys(AREAS) as Array<keyof typeof AREAS>).map((key) => (
            <button type="button" key={key} className={area === key ? 'on' : ''} onClick={() => go(key)}>{AREAS[key].label}</button>
          ))}
        </nav>
        {area !== 'home' && (
          <>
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
              <button type="button" className="live-link" title="My account" aria-pressed={accountOpen} onClick={() => { setSelected(null); setAdminOpen(false); setError(''); setNotice(''); setAccountOpen(true); }}>{user.displayName}</button>
              <button type="button" className="live-quiet" onClick={signOut}>Sign out</button>
            </>
          ) : <button type="button" className="live-quiet" onClick={() => openSignIn()}>Sign in</button>}
          {isAdmin && <button type="button" className="live-quiet" aria-pressed={adminOpen} onClick={() => { setSelected(null); setError(''); setNotice(''); setAccountOpen(false); setAdminOpen(true); }}>Admin</button>}
          <button type="button" className="live-quiet" onClick={onOpenDemo}>Demo</button>
        </div>
      </header>
      <main className="sw-main">
        {error && <div className="live-alert error" role="alert">{error}</div>}
        {notice && <output className="live-alert success">{notice}</output>}
        {emailEnabled && user && !isGuest && !user.emailVerified && (
          <div className="live-alert">
            Confirm your email address to get booking updates by email. Check your inbox, or{' '}
            <button type="button" className="live-link" disabled={busy} onClick={() => run(() => liveApi.resendVerification(), 'Confirmation email sent. It can take a minute to arrive.')}>send the link again</button>.
          </div>
        )}
        {content()}
      </main>
      <footer className="live-footer">Softwave preview · no payments yet. <a href={`${import.meta.env.BASE_URL}samples/credits.html`} target="_blank" rel="noreferrer">Photo credits</a> · <a href={`${import.meta.env.BASE_URL}privacy.html`} target="_blank" rel="noreferrer">Privacy notice</a></footer>
    </div>
  );
}
