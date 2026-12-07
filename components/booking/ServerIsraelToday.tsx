'use client';

import { createContext, useContext, type ReactNode } from 'react';

const ServerIsraelTodayContext = createContext<string | null>(null);
const ServerBirthdayPricingEnabledContext = createContext<boolean | undefined>(undefined);
const ServerLoyaltyEnabledContext = createContext<boolean | undefined>(undefined);

/**
 * Hands Israel's business date (and optional server-side Wix birthday pricing capability), as the
 * server read them for this request, to the booking page, so the first HTML already carries the
 * calendar and birthday eligibility instead of a placeholder or client-side race.
 */
export function ServerIsraelTodayProvider({
  value,
  birthdayDiscountEnabled,
  loyaltyEnabled,
  children,
}: {
  value: string;
  birthdayDiscountEnabled?: boolean;
  loyaltyEnabled?: boolean;
  children: ReactNode;
}) {
  return (
    <ServerIsraelTodayContext.Provider value={value}>
      <ServerBirthdayPricingEnabledContext.Provider value={birthdayDiscountEnabled}>
        <ServerLoyaltyEnabledContext.Provider value={loyaltyEnabled}>
          {children}
        </ServerLoyaltyEnabledContext.Provider>
      </ServerBirthdayPricingEnabledContext.Provider>
    </ServerIsraelTodayContext.Provider>
  );
}

/** The server's Israel date for this request, or null outside the booking layout. */
export function useServerIsraelToday(): string | null {
  return useContext(ServerIsraelTodayContext);
}

/** Whether the Wix Birthday Pricing provider is enabled on the server, or `undefined` outside BookLayout. */
export function useServerBirthdayPricingEnabled(): boolean | undefined {
  return useContext(ServerBirthdayPricingEnabledContext);
}

/** Whether SimDream Crew Club live Wix Loyalty is enabled on the server, or `undefined` outside BookLayout. */
export function useServerLoyaltyEnabled(): boolean | undefined {
  return useContext(ServerLoyaltyEnabledContext);
}
