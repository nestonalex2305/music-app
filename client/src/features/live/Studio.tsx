import type { ArtistProfile, Booking } from './liveApi';
import { Empty, PageHead, Photo, type ProfileRef } from './ui';

type Props = {
  profiles: ProfileRef[];
  activeId: string;
  onSelect: (id: string) => void;
  bookings: Booking[];
  onManage: () => void;
  onEnquiries: () => void;
  onView: (ref: ProfileRef) => void;
};

export default function Studio(props: Props) {
  const active = props.profiles.find((item) => item.profile.id === props.activeId) ?? props.profiles[0];

  if (!active) {
    return (
      <>
        <PageHead title="Your studio">Set up an artist or orchestra identity to get started.</PageHead>
        <Empty title="No profiles yet"><button type="button" className="live-primary" onClick={props.onManage}>Create a profile</button></Empty>
      </>
    );
  }

  const { kind, profile } = active;
  const videos = (profile.performances ?? []).filter((item) => item.status === 'PUBLISHED' && item.mediaAsset?.publicUrl).length;
  const releases = kind === 'artist' ? (profile as ArtistProfile).releases ?? [] : [];
  const own = props.bookings.filter((booking) => booking.orchestraProfile.id === profile.id);
  const countOf = (status: string) => own.filter((booking) => booking.status === status).length;

  const nextStep = !profile.coverUrl ? ['Add a cover photo', 'Pages with a cover photo give visitors a better first impression.']
    : !profile.headline ? ['Write a tagline', 'One line that tells visitors what you sound like.']
      : !profile.imageUrl ? ['Add a profile photo', 'It appears in discovery and on your studio.']
        : !videos ? ['Publish a performance video', 'Event customers want to hear you before they enquire.']
          : !profile.isPublished ? ['Publish your page', 'Your page is private until you publish it.']
            : null;

  const stats: Array<[string, number]> = kind === 'orchestra'
    ? [['New enquiries', countOf('ENQUIRY_RECEIVED')], ['Awaiting your confirmation', countOf('AWAITING_CONFIRMATION')], ['Followers', profile._count?.followers ?? 0]]
    : [['Followers', profile._count?.followers ?? 0], ['Published videos', videos], ['Releases', releases.length]];

  return (
    <>
      {props.profiles.length > 1 && (
        <div className="sw-row sw-identities" role="group" aria-label="Choose a profile">
          {props.profiles.map((item) => (
            <button type="button" key={item.profile.id} className={`sw-chip ${item.profile.id === profile.id ? 'on' : ''}`} onClick={() => props.onSelect(item.profile.id)}>{item.profile.displayName}</button>
          ))}
        </div>
      )}
      <div className="sw-cover sw-studio">
        <Photo className="sw-cover-image" src={profile.coverUrl} />
        <div>
          <Photo className="sw-avatar" src={profile.imageUrl} name={profile.displayName} />
          <div>
            <span className="sw-tag">{[kind === 'artist' ? 'Artist' : 'Orchestra', profile.city, profile.hiddenAt ? 'Hidden by Softwave' : profile.isPublished ? 'Published' : 'Private draft', profile.verifiedAt ? 'Verified' : ''].filter(Boolean).join(' · ')}</span>
            <h1>{profile.displayName}</h1>
            <p>{profile.headline || 'No tagline yet.'}</p>
          </div>
        </div>
      </div>

      {profile.hiddenAt && <p className="live-alert error">Visitors cannot see this page. Reason: {profile.hiddenReason}</p>}

      <div className="sw-card sw-pad sw-next">
        <div>
          <h3>{nextStep ? nextStep[0] : 'Your page is in good shape'}</h3>
          <p>{nextStep ? nextStep[1] : 'Keep your videos and availability up to date.'}</p>
        </div>
        <div className="sw-row">
          {profile.isPublished && !profile.hiddenAt && <button type="button" className="live-secondary" onClick={() => props.onView(active)}>View public page</button>}
          <button type="button" className="live-primary" onClick={props.onManage}>Edit profile</button>
        </div>
      </div>

      <h2>At a glance</h2>
      <div className="sw-grid">
        {stats.map(([label, value]) => (
          <div className="sw-card sw-pad" key={label}><span className="sw-muted">{label}</span><div className="sw-stat">{value}</div></div>
        ))}
      </div>

      <h2>Portfolio</h2>
      <div className="sw-grid">
        <div className="sw-card sw-pad"><h3>Photos and tagline</h3><p>The first thing visitors see.</p><button type="button" className="live-secondary" onClick={props.onManage}>Manage</button></div>
        <div className="sw-card sw-pad"><h3>Videos</h3><p>{videos} published live {videos === 1 ? 'performance' : 'performances'}.</p><button type="button" className="live-secondary" onClick={props.onManage}>Manage</button></div>
        {kind === 'artist'
          ? <div className="sw-card sw-pad"><h3>Releases</h3><p>{releases.length} in your catalogue.</p><button type="button" className="live-secondary" onClick={props.onManage}>Manage</button></div>
          : <div className="sw-card sw-pad"><h3>Bookings</h3><p>{own.length} enquiries so far.</p><button type="button" className="live-secondary" onClick={props.onEnquiries}>Open enquiries</button></div>}
      </div>
    </>
  );
}
