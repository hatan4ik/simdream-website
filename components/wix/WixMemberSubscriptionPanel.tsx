'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, LogIn, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import type { Language } from '@/lib/i18n/translations';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/lib/auth/auth-context';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  SUBSCRIPTION_MEMBER_PANEL_COPY_HE,
  type SubscriptionMemberPanelCopy,
} from '@/lib/data/subscription-member-panel-he';
import { useOptionalNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { isWixBrowserClientConfigured } from '@/lib/wix/member-client-config';
import {
  wixSubscriptionBookingPackageForPlan,
  type WixSubscriptionBookingPackageId,
} from '@/lib/wix/subscription-redemption';

/** The `/book?package=` slug of the package a Wix plan redeems against (consumer or PRO). */
function bookingSlugFor(packageId: WixSubscriptionBookingPackageId): string {
  return SIMULATOR_PACKAGES.find((pkg) => pkg.id === packageId)?.slug ?? 'captains-command-60';
}

interface SubscriptionOrder {
  id: string;
  name: string;
  bookingPackageId: WixSubscriptionBookingPackageId | null;
}

interface WixMemberSubscriptionPanelProps {
  language: Language;
  /** Compact layout for `/dashboard` (omits duplicate Sign Out button, member name & signup blurb). */
  compact?: boolean;
  /** SSR-hydrated copy slice passed from `SubscriptionsView` (avoids an extra namespace fetch). */
  memberPanelCopy?: SubscriptionMemberPanelCopy;
}

function isActiveOrder(status: string): boolean {
  return status === 'ACTIVE';
}

export function WixMemberSubscriptionPanel({
  language,
  compact = false,
  memberPanelCopy,
}: WixMemberSubscriptionPanelProps) {
  const namespaceCopy = useOptionalNamespaceCopy('subscriptions', language, !memberPanelCopy);
  const copy = memberPanelCopy ?? namespaceCopy?.memberPanel ?? SUBSCRIPTION_MEMBER_PANEL_COPY_HE;
  const localHref = useLocalizedInternalHref();
  const { user, isLoading: authLoading, logout, startWixMemberSignIn } = useAuth();
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [orders, setOrders] = useState<SubscriptionOrder[]>([]);
  const [hasLoadError, setHasLoadError] = useState(false);
  const [hasSignInError, setHasSignInError] = useState(false);
  const wixMemberEnabled = isWixBrowserClientConfigured();
  const signedIn = wixMemberEnabled && Boolean(user);
  const loading = authLoading || loadingOrders;
  const errorMessage = hasSignInError ? copy.signInFailed : hasLoadError ? copy.loadFailed : null;

  useEffect(() => {
    let active = true;

    if (!signedIn) {
      setOrders([]);
      setHasLoadError(false);
      setLoadingOrders(false);
      return () => {
        active = false;
      };
    }

    setLoadingOrders(true);
    setHasLoadError(false);

    void (async () => {
      try {
        const {
          getWixMemberClient,
          clearIfWixSessionRejected,
          notifyWixMemberSessionChanged,
          listWixMemberOrders,
        } = await import('@/lib/wix/member-client');
        if (!active) return;
        const client = getWixMemberClient();
        try {
          const ordersResult = await listWixMemberOrders(client, 50);
          if (!active) return;
          setOrders(
            (ordersResult.orders ?? [])
              .filter((order) => isActiveOrder(order.status ?? ''))
              .map((order) => ({
                id: order.id ?? order._id ?? order.planId ?? order.planName ?? 'subscription',
                name: order.planName ?? '',
                bookingPackageId: order.planId
                  ? wixSubscriptionBookingPackageForPlan(order.planId, order.planName ?? undefined)
                  : null,
              }))
          );
        } catch (err: unknown) {
          if (clearIfWixSessionRejected(err)) {
            notifyWixMemberSessionChanged();
          }
          if (!active) return;
          setOrders([]);
          setHasLoadError(true);
        }
      } catch {
        if (!active) return;
        setOrders([]);
        setHasLoadError(true);
      } finally {
        if (active) setLoadingOrders(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [signedIn]);

  const signIn = async () => {
    setHasSignInError(false);
    setHasLoadError(false);
    try {
      await startWixMemberSignIn(`${window.location.pathname}${window.location.search}${window.location.hash}`);
    } catch {
      setHasSignInError(true);
    }
  };

  const renderOrderList = (isCompact: boolean) => (
    <ul className="space-y-2">
      {orders.map((order) => {
        const displayName = order.name || copy.title;
        return (
          <li
            key={order.id}
            className={
              isCompact
                ? 'flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-200'
                : 'flex flex-wrap sm:flex-nowrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-sm text-slate-200'
            }
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span
              title={displayName}
              className={isCompact ? 'min-w-0 flex-1 font-medium sm:truncate' : 'min-w-0 flex-1 sm:truncate'}
            >
              {displayName}
            </span>
            <span className={isCompact ? 'text-xs font-semibold text-emerald-400' : 'text-xs text-emerald-300'}>
              {copy.active}
            </span>
            {order.bookingPackageId && (
              <Link
                href={localHref(`/book?package=${bookingSlugFor(order.bookingPackageId)}&subscription=wix`)}
                className={
                  isCompact
                    ? 'shrink-0 text-xs font-semibold text-sky-400 hover:underline'
                    : 'shrink-0 text-xs font-semibold text-sky-300 hover:text-sky-200 hover:underline'
                }
              >
                {copy.redeem}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );

  const memberName = user?.fullName || null;

  if (compact && signedIn) {
    return (
      <section
        id="flight-deck"
        aria-labelledby="flight-deck-heading"
        className="rounded-2xl border border-slate-800 bg-slate-900/80 px-5 py-4 scroll-mt-24 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="flight-deck-heading" className="text-base font-bold text-white flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
            <span>{copy.title}</span>
          </h2>
          <Link href={localHref('/subscriptions')} className="text-xs font-semibold text-sky-400 hover:underline">
            {copy.exploreTracks}
          </Link>
        </div>

        {errorMessage && <p role="alert" className="text-xs text-red-300">{errorMessage}</p>}

        {loading ? (
          <p role="status" className="text-xs text-slate-400">{copy.loading}</p>
        ) : orders.length ? (
          renderOrderList(true)
        ) : errorMessage ? null : (
          <p className="text-xs text-slate-400">{copy.noActive}</p>
        )}
      </section>
    );
  }

  return (
    <section
      id="flight-deck"
      aria-labelledby="flight-deck-heading"
      className="rounded-3xl border border-sky-500/25 bg-sky-500/5 p-5 sm:p-6 scroll-mt-24"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-300">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{copy.eyebrow}</span>
          </div>
          <h2 id="flight-deck-heading" className="text-xl font-semibold text-white">{copy.title}</h2>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
            {signedIn ? copy.signedIn : copy.signedOut}
          </p>
        </div>

        {loading ? null : signedIn ? (
          <Button type="button" variant="outline" onClick={logout}>
            <LogOut className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            <span>{copy.signOut}</span>
          </Button>
        ) : (
          <Button variant="primary" onClick={() => void signIn()}>
            <LogIn className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            <span>{copy.signIn}</span>
          </Button>
        )}
      </div>

      {errorMessage && <p role="alert" className="mt-4 text-sm text-red-300">{errorMessage}</p>}

      {loading ? (
        <p role="status" className="mt-5 text-sm text-slate-400">{copy.loading}</p>
      ) : signedIn ? (
        <div className="mt-5 space-y-2">
          {memberName && (
            <p className="flex items-center gap-2 text-sm text-slate-200">
              <UserRound className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span>{memberName}</span>
            </p>
          )}
          {orders.length ? (
            renderOrderList(false)
          ) : errorMessage ? null : (
            <p className="text-sm text-slate-400">{copy.noActive}</p>
          )}
        </div>
      ) : null}
    </section>
  );
}
