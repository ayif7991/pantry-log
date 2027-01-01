import { describe, expect, it } from 'vitest';
import { codeFromInvite, inviteLink, updateInviteAddress } from './pantryCode';

describe('invite links', () => {
  it('round-trips a pantry code', () => {
    const link = inviteLink('ABC345', 'https://example.test/');
    expect(link).toBe('https://example.test/#join=ABC345');
    expect(codeFromInvite(new URL(link).hash)).toBe('ABC345');
  });

  it('ignores missing or invalid codes', () => {
    expect(codeFromInvite('')).toBeNull();
    expect(codeFromInvite('#join=ABC12')).toBeNull();
    expect(codeFromInvite('#other=ABC345')).toBeNull();
  });

  it('follows a switch to another pantry, so a reload stays there', () => {
    history.replaceState(null, '', '#join=ABC345');
    updateInviteAddress('XYZ789');
    expect(location.hash).toBe('#join=XYZ789');
  });

  it('leaves an address without an invite alone', () => {
    history.replaceState(null, '', '#other');
    updateInviteAddress('XYZ789');
    expect(location.hash).toBe('#other');
  });
});
