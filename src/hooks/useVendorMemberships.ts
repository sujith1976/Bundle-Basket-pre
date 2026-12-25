import { useEffect, useState } from 'react';
import { getMyApprovedVendorMemberships } from '@/services/vendorProductService';
import type { VendorMembership } from '@/services/vendorProductService';

type MembershipState = {
  userId: string;
} & (
  | { status: 'loading'; memberships: VendorMembership[]; error: null }
  | { status: 'ready'; memberships: VendorMembership[]; error: null }
  | { status: 'error'; memberships: VendorMembership[]; error: string }
);

export function useVendorMemberships(userId: string) {
  const [state, setState] = useState<MembershipState>({
    userId,
    status: 'loading',
    memberships: [],
    error: null,
  });
  const [retryVersion, setRetryVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ userId, status: 'loading', memberships: [], error: null });

    void getMyApprovedVendorMemberships().then((memberships) => {
      if (active) setState({ userId, status: 'ready', memberships, error: null });
    }).catch((cause: unknown) => {
      if (!active) return;
      setState({
        userId,
        status: 'error',
        memberships: [],
        error: cause instanceof Error ? cause.message : 'Unable to load vendor memberships.',
      });
    });

    return () => { active = false; };
  }, [retryVersion, userId]);

  const visibleState = state.userId === userId
    ? state
    : { userId, status: 'loading' as const, memberships: [], error: null };

  return {
    ...visibleState,
    retry: () => setRetryVersion((version) => version + 1),
  };
}
