// The sample content migration creates profiles owned by this account. Nobody can
// sign in as it, so an enquiry sent to a sample orchestra would never be answered.
export const SAMPLE_OWNER_EMAIL = 'sample-content@softwave.invalid';

export const sampleMembers = { where: { user: { email: SAMPLE_OWNER_EMAIL } }, select: { id: true } };

/** Replaces the member rows selected with "sampleMembers" by a plain flag. */
export function withSampleFlag<T extends { members: unknown[] }>({ members, ...profile }: T) {
  return { ...profile, isSample: members.length > 0 };
}
