import { useState, type ReactNode } from 'react';
import type { ArtistProfile, OrchestraProfile, ProfileKind } from './liveApi';

export type AnyProfile = ArtistProfile | OrchestraProfile;
export type ProfileRef = { kind: ProfileKind; profile: AnyProfile };

export const formatMoney = (minor: number | null | undefined, currency = 'INR') => {
  if (minor === null || minor === undefined) return 'Quote on request';
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(minor / 100);
};

export const GENRES = ['Folk', 'Melody', 'Cinema songs', 'Devotional'];

export const isVideoFile = (url: string) => /\.(mp4|webm|ogv)(\?|$)/i.test(url);

export const splitList = (value: string) => value.split(',').map((item) => item.trim()).filter(Boolean);

export const asOrchestra = (profile: AnyProfile) => profile as OrchestraProfile;

/** Stored links are either full HTTPS addresses or bundled sample paths. */
export const assetUrl = (value: string) => (value.startsWith('https://') ? value : `${import.meta.env.BASE_URL}${value}`);

const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase();

/** A picture that falls back to a gradient with initials when there is no image or it fails to load. */
export function Photo({ src, name = '', className = '' }: { src: string; name?: string; className?: string }) {
  const [failed, setFailed] = useState('');
  if (!src || failed === src) {
    return <span className={`sw-photo sw-photo-empty ${className}`} aria-hidden="true">{initials(name)}</span>;
  }
  return <img className={`sw-photo ${className}`} src={assetUrl(src)} alt="" onError={() => setFailed(src)} />;
}

export function Brand() {
  return (
    <>
      <img className="sw-mark" src={`${import.meta.env.BASE_URL}logo-mark.png`} alt="" />
      <span>Soft<b>wave</b></span>
    </>
  );
}

export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="sw-hero">
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="live-empty">
      <strong>{title}</strong>
      {children}
    </div>
  );
}
