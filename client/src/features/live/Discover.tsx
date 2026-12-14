import { useState, type FormEvent } from 'react';
import type { ArtistProfile, OrchestraProfile, ProfileKind } from './liveApi';
import { Empty, formatMoney, GENRES, PageHead, Photo } from './ui';

export type Filters = { q: string; city: string; genre: string };

type Props = {
  title: string;
  /** Events offers only bookable orchestras; Fans offers both. */
  kinds: ProfileKind[];
  artists: ArtistProfile[];
  orchestras: OrchestraProfile[];
  filters: Filters;
  onFilter: (filters: Filters) => void;
  shortlist: OrchestraProfile[];
  ownIds: Set<string>;
  busy: boolean;
  onOpen: (kind: ProfileKind, id: string) => void;
  onShortlist: (id: string) => void;
};

export default function Discover(props: Props) {
  const [kind, setKind] = useState<ProfileKind>(props.kinds[0]);
  const [sort, setSort] = useState<'followers' | 'price'>('followers');
  const [draft, setDraft] = useState(props.filters);
  const [comparing, setComparing] = useState(false);
  const shortlistedIds = new Set(props.shortlist.map((profile) => profile.id));
  const followers = (profile: ArtistProfile | OrchestraProfile) => profile._count?.followers ?? 0;
  const artists = [...props.artists].sort((a, b) => followers(b) - followers(a));
  const orchestras = [...props.orchestras].sort((a, b) => (sort === 'price'
    ? (a.startingPriceMinor ?? Infinity) - (b.startingPriceMinor ?? Infinity)
    : followers(b) - followers(a)));
  const selectedCount = props.shortlist.length;

  const search = (event: FormEvent) => {
    event.preventDefault();
    props.onFilter(draft);
  };
  const pickGenre = (genre: string) => {
    const next = { ...draft, genre };
    setDraft(next);
    props.onFilter(next);
  };

  const rows: Array<[string, (profile: OrchestraProfile) => string]> = [
    ['Starting price', (p) => formatMoney(p.startingPriceMinor, p.currency)],
    ['Ensemble', (p) => p.ensembleSize || 'Not listed'],
    ['City', (p) => p.city || 'Not listed'],
    ['Travels', (p) => p.travelArea || 'Not listed'],
    ['Languages', (p) => p.languages.join(', ') || 'Not listed'],
    ['Genres', (p) => p.genres.join(', ') || 'Not listed'],
    ['Verification', (p) => (p.verifiedAt ? 'Verified' : 'Not verified')],
  ];

  return (
    <>
      <PageHead title={props.title} />
      <form className="sw-search" onSubmit={search}>
        {props.kinds.length > 1 && props.kinds.map((item) => (
          <button type="button" key={item} className={`sw-chip ${kind === item ? 'on' : ''}`} onClick={() => setKind(item)}>
            {item === 'artist' ? 'Artists' : 'Orchestras'}
          </button>
        ))}
        <input className="grow" aria-label="Name or style" placeholder="Search by name" value={draft.q} onChange={(event) => setDraft({ ...draft, q: event.target.value })} />
        <input aria-label="City" placeholder="Any city" value={draft.city} onChange={(event) => setDraft({ ...draft, city: event.target.value })} />
        {kind === 'orchestra' && (
          <select aria-label="Sort by" value={sort} onChange={(event) => setSort(event.target.value as 'followers' | 'price')}>
            <option value="followers">Most followed</option>
            <option value="price">Lowest price</option>
          </select>
        )}
        <button className="live-primary" disabled={props.busy}>Search</button>
      </form>
      <div className="sw-row sw-genres">
        {['', ...GENRES].map((genre) => (
          <button type="button" key={genre || 'all'} className={`sw-chip ${props.filters.genre === genre ? 'on' : ''}`} onClick={() => pickGenre(genre)}>
            {genre || 'All'}
          </button>
        ))}
      </div>

      {kind === 'artist' ? (
        artists.length ? (
          <div className="sw-people">
            {artists.map((profile) => (
              <button type="button" className="sw-person" key={profile.id} onClick={() => props.onOpen('artist', profile.id)}>
                <Photo className="sw-round" src={profile.imageUrl} name={profile.displayName} />
                <strong>{profile.displayName}{profile.verifiedAt ? ' ✓' : ''}</strong>
                <small>{[profile.genres[0], profile.city].filter(Boolean).join(' · ')}</small>
                <small>{followers(profile)} followers</small>
              </button>
            ))}
          </div>
        ) : <Empty title="No artists match"><p>Try another genre, name or city.</p></Empty>
      ) : (
        orchestras.length ? (
          <div className="sw-grid">
            {orchestras.map((profile) => {
              const own = props.ownIds.has(profile.id);
              const picked = shortlistedIds.has(profile.id);
              return (
                <article className="sw-card" key={profile.id}>
                  <Photo className="sw-wide" src={profile.coverUrl} name={profile.displayName} />
                  <div className="sw-pad">
                    <h3>{profile.displayName}</h3>
                    <span className="sw-muted">{[profile.city, profile.ensembleSize, profile.languages.join(', ')].filter(Boolean).join(' · ')}</span>
                    <div className="sw-row">{profile.genres.map((genre) => <span className="sw-tag" key={genre}>{genre}</span>)}</div>
                    <div className="sw-price">From {formatMoney(profile.startingPriceMinor, profile.currency)}</div>
                    <span className="sw-muted">{profile.verifiedAt ? 'Verified ✓' : 'Not verified'} · {own ? 'Your page' : profile.isSample ? 'Sample, cannot be booked' : 'Availability confirmed on enquiry'}</span>
                    <div className="sw-row">
                      <button type="button" className="live-primary" onClick={() => props.onOpen('orchestra', profile.id)}>{own || profile.isSample ? 'View page' : 'View & enquire'}</button>
                      {!own && (
                        <button type="button" className="live-secondary" aria-pressed={picked} disabled={props.busy} onClick={() => props.onShortlist(profile.id)}>
                          {picked ? 'Added ✓' : 'Compare'}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : <Empty title="No orchestras match"><p>Try another genre, name or city.</p></Empty>
      )}

      {kind === 'orchestra' && selectedCount > 0 && (
        <div className={`sw-compare ${comparing && selectedCount >= 3 ? '' : 'sticky'}`}>
          <div className="sw-compare-bar">
            <span>{selectedCount} of 5 selected{selectedCount < 3 ? ` · add ${3 - selectedCount} more to compare` : ''}</span>
            <button type="button" className="live-primary" disabled={selectedCount < 3} onClick={() => setComparing(!comparing)}>
              {comparing && selectedCount >= 3 ? 'Hide comparison' : 'Compare'}
            </button>
          </div>
          {comparing && selectedCount >= 3 && (
            <div className="sw-card sw-table">
              <table>
                <thead>
                  <tr>
                    <th />
                    {props.shortlist.map((profile) => (
                      <th key={profile.id}>
                        <button type="button" className="live-link" onClick={() => props.onOpen('orchestra', profile.id)}>{profile.displayName}</button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([label, value]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      {props.shortlist.map((profile) => <td key={profile.id}>{value(profile)}</td>)}
                    </tr>
                  ))}
                  <tr>
                    <th scope="row">Selection</th>
                    {props.shortlist.map((profile) => (
                      <td key={profile.id}><button type="button" className="live-quiet" onClick={() => props.onShortlist(profile.id)}>Remove</button></td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </>
  );
}
