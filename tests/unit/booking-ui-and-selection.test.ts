import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BookingUrlIntent } from '@/components/booking/hooks/use-booking-url-intent';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  applyCustomerDraftPatch,
  mergeUserContactIntoDraft,
  syncAuthUserToCustomerDraft,
  useCustomerContactSeed,
  useCustomerDraft,
} from '@/lib/customer/customer-draft';
import { hydrateBookingSchedulerCopy } from '@/lib/i18n/booking-scheduler-meta';
import { resolveNamespaceCopy } from '@/lib/i18n/namespace-registry';
import { getLocalizedPackages, translations } from '@/lib/i18n/translations';
import {
  WIX_DEFAULT_COUNTRY_CODE,
  patchWixCartCustomerInfo,
  patchWixCheckoutShippingContact,
} from '@/lib/wix/checkout-prefill';
import type { FlightAddon, FlightSlot, MissionManifestCalculation, SimulatorPackage } from '@/types';

import { getReactHookHarness } from './_support/react-hook-harness';

const languageOverride = vi.hoisted(() => ({
  forceEnglish: false,
}));

const connection = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock('next/server', () => ({ connection }));

vi.mock('react', async (importOriginal) => {
  const { wrapReactWithHookHarness } = await import('./_support/react-hook-harness');
  return wrapReactWithHookHarness(await importOriginal<typeof import('react')>());
});

vi.mock('@/lib/i18n/use-booking-scheduler-copy', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/i18n/use-booking-scheduler-copy')>();
  return {
    ...actual,
    useBookingSchedulerCopy: () => {
      if (!languageOverride.forceEnglish) return actual.useBookingSchedulerCopy();
      return hydrateBookingSchedulerCopy(resolveNamespaceCopy('booking-scheduler', 'en'), 'en');
    },
  };
});

vi.mock('@/lib/i18n/language-context', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/i18n/language-context')>();
  return {
    ...actual,
    useLanguage: () => {
      if (!languageOverride.forceEnglish) return actual.useLanguage();
      return {
        language: 'en' as const,
        setLanguage: () => {},
        t: translations.en,
        isRTL: false,
      };
    },
  };
});

import BookLayout from '@/app/(public)/book/layout';
import { OrderSummary } from '@/components/booking/OrderSummary';
import { ServerIsraelTodayProvider, useServerIsraelToday } from '@/components/booking/ServerIsraelToday';
import { useBookingSchedule, type BookingSchedule } from '@/components/booking/hooks/use-booking-schedule';
import { useBookingSelection } from '@/components/booking/hooks/use-booking-selection';
import { KantorovichCalendarScheduler } from '@/components/scheduler/KantorovichCalendarScheduler';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { useClientValue } from '@/lib/ui/use-client-value';

// ---------------------------------------------------------------------------
// useBookingSelection ?package= sync on language switch
// ---------------------------------------------------------------------------

const BASE_INTENT: BookingUrlIntent = {
  selectedRoute: undefined,
  requestedRoute: undefined,
  selectedAdventure: undefined,
  experiencesCopy: null,
  requestedAddonIds: [],
  defaultPackageSlug: 'captains-command-60',
  initialVoucherCode: '',
  wixSubscriptionRequested: false,
};

const hookHarness = getReactHookHarness();

describe('useBookingSelection ?package= sync on language switch', () => {
  beforeEach(() => {
    hookHarness.active = true;
  });

  afterEach(() => {
    hookHarness.reset();
  });

  it('preserves a user-selected duration when searchParams identity changes with the same ?package= slug', () => {
    const run = (packageParam: string, packages = SIMULATOR_PACKAGES) => {
      hookHarness.beginRender();
      const result = useBookingSelection({
        searchParams: new URLSearchParams({ package: packageParam }),
        intent: BASE_INTENT,
        localizedPackages: packages,
        localizedAddons: FLIGHT_ADDONS,
      });
      hookHarness.flushChangedEffects();
      return result;
    };

    // 1. Initial load on /book?package=captains-command-60 -> 60m package selected.
    let selection = run('captains-command-60');
    expect(selection.selectedPackage.id).toBe('pkg-captain-60');

    // 2. User manually selects 90m duration.
    const pkg90 = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-ultimate-90')!;
    selection.handleSelectPackage(pkg90);
    selection = run('captains-command-60');
    expect(selection.selectedPackage.id).toBe('pkg-ultimate-90');

    // 3. Language switch creates a new searchParams object & new localizedPackages array with same ?package=.
    const relocalizedPackages = SIMULATOR_PACKAGES.map((p) => ({ ...p, title: `EN ${p.title}` }));
    selection = run('captains-command-60', relocalizedPackages);
    expect(selection.selectedPackage.id).toBe('pkg-ultimate-90');
    expect(selection.activePackage.title).toBe(`EN ${pkg90.title}`);

    // 4. Navigating to a genuinely different ?package= updates selection on next render.
    run('discovery-30', relocalizedPackages);
    selection = run('discovery-30', relocalizedPackages);
    expect(selection.selectedPackage.id).toBe('pkg-discovery-30');
  });
});

// ---------------------------------------------------------------------------
// Booking first paint (SSR Israel today & loading state)
// ---------------------------------------------------------------------------

// `/book` used to serve only a placeholder: the calendar waited for the browser's clock, so nothing
// of the booking frame painted before every script had loaded. The server now supplies Israel's date
// for the first HTML, and the browser re-reads its own clock after hydration.

const PACKAGES_HE = getLocalizedPackages('he');
const CAPTAIN_60 = PACKAGES_HE.find((pkg) => pkg.id === 'pkg-captain-60') as SimulatorPackage;

function serverRenderedSchedule(serverToday: string | null): BookingSchedule {
  let captured: BookingSchedule | undefined;
  function Probe() {
    captured = useBookingSchedule({ selectedPackage: CAPTAIN_60, requiredMissionMinutes: CAPTAIN_60.durationMinutes });
    return null;
  }
  const probe = React.createElement(Probe);
  renderToStaticMarkup(
    serverToday === null ? probe : React.createElement(ServerIsraelTodayProvider, { value: serverToday, children: probe })
  );
  if (!captured) throw new Error('the schedule hook did not render');
  return captured;
}

describe('useClientValue on the server', () => {
  function serverRendered(serverValue?: string): string {
    function Probe() {
      const value = serverValue === undefined ? useClientValue(() => 'browser') : useClientValue(() => 'browser', serverValue);
      return React.createElement('i', null, String(value));
    }
    return renderToStaticMarkup(React.createElement(Probe));
  }

  it('renders the value the server supplied', () => {
    expect(serverRendered('2026-11-27')).toBe('<i>2026-11-27</i>');
  });

  it('still renders nothing when the server supplied no value', () => {
    expect(serverRendered()).toBe('<i>null</i>');
  });
});

describe('the booking schedule in the first HTML', () => {
  it('opens on the day after the Israel date the server supplied', () => {
    const schedule = serverRenderedSchedule('2026-11-27');
    expect(schedule.browserIsraelToday).toBe('2026-11-27');
    expect(schedule.calendarTodayYmd).toBe('2026-11-27');
    expect(schedule.selectedDate).toBe('2026-11-28');
  });

  it('crosses a year end', () => {
    expect(serverRenderedSchedule('2026-12-31').selectedDate).toBe('2027-01-01');
  });

  it('reports departures as loading until the first answer, and never as an empty day', () => {
    const schedule = serverRenderedSchedule('2026-11-27');
    expect(schedule.loadingSlots).toBe(true);
    // The page-level state keeps its own vocabulary: nothing has been requested yet.
    expect(schedule.slotsState).toBe('idle');
  });

  it('keeps the placeholder path when no server date is available', () => {
    const schedule = serverRenderedSchedule(null);
    expect(schedule.browserIsraelToday).toBeNull();
    expect(schedule.selectedDate).toBe('');
  });
});

describe('the calendar while departures load', () => {
  function calendarHtml(loading: boolean): string {
    return renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        { initialLanguage: 'he', children: null },
        React.createElement(KantorovichCalendarScheduler, {
          selectedDate: '2026-11-28',
          calendarTodayYmd: '2026-11-27',
          onSelectDate: () => undefined,
          selectedPackage: CAPTAIN_60,
          packages: PACKAGES_HE,
          onSelectPackage: () => undefined,
          slots: [],
          selectedSlot: null,
          onSelectSlot: () => undefined,
          durationAvailability: {},
          loading,
        })
      )
    );
  }

  it('shows the calendar, the durations and a loading grid, with no claim about availability', () => {
    const html = calendarHtml(true);
    expect(html).toContain('data-calendar-date="2026-11-28"');
    expect(html).toContain('data-booking-duration="60"');
    expect(html).toContain('animate-pulse');
    expect(html).not.toContain('אין שעות פנויות למשך טיסה זה בתאריך שנבחר.');
    expect(html).not.toContain('0 שעות פנויות');
    expect(html).not.toContain('0 מקומות היום');
  });

  it('still says so when a loaded day has no departures', () => {
    const html = calendarHtml(false);
    expect(html).toContain('אין שעות פנויות למשך טיסה זה בתאריך שנבחר.');
    expect(html).toContain('0 שעות פנויות');
  });
});

describe('the /book layout', () => {
  afterEach(() => {
    vi.useRealTimers();
    connection.mockClear();
  });

  function Probe() {
    return React.createElement('i', null, String(useServerIsraelToday()));
  }

  it('reads Israel\'s date for each request, never once at build time', async () => {
    vi.useFakeTimers();
    // 23:59 on 27 November in Israel (UTC+2 in winter).
    vi.setSystemTime(new Date('2026-11-27T21:59:00Z'));
    const beforeMidnight = renderToStaticMarkup(await BookLayout({ children: React.createElement(Probe) }));
    // 00:01 on 28 November in Israel.
    vi.setSystemTime(new Date('2026-11-27T22:01:00Z'));
    const afterMidnight = renderToStaticMarkup(await BookLayout({ children: React.createElement(Probe) }));

    expect(beforeMidnight).toBe('<i>2026-11-27</i>');
    expect(afterMidnight).toBe('<i>2026-11-28</i>');
    expect(connection).toHaveBeenCalledTimes(2);
  });
});

// ---------------------------------------------------------------------------
// OrderSummary add-on remove button
// ---------------------------------------------------------------------------

const SUMMARY_ADDONS: FlightAddon[] = [
  {
    id: 'addon-cold-dark',
    name: 'Cold & Dark Startup',
    description: 'Full pre-flight cockpit initialization.',
    priceIls: 150,
    durationMinutes: 15,
    icon: 'Zap',
  },
];

const SUMMARY_SLOT: FlightSlot = {
  id: 'slot-1015',
  date: '2026-11-09',
  startTime: '10:15',
  endTime: '11:15',
  reservedEndTime: '11:30',
  durationMinutes: 60,
  totalReservedMinutes: 75,
  available: true,
  blockPeriod: 'morning',
  blockLabel: 'Block 1',
  isPrimeTime: false,
  dynamicPriceIls: 690,
  basePriceIls: 690,
  yieldPerMinIls: 11.5,
  maxAvailableMinutes: 120,
};

const SUMMARY_MANIFEST: MissionManifestCalculation = {
  cleanPackageTitle: "Captain's Command 60",
  baseDurationMinutes: 60,
  addonsDurationMinutes: 15,
  totalDurationMinutes: 75,
  startTime: '10:15',
  effectiveEndTime: '11:30',
  maxAvailableMinutes: 120,
  basePriceIls: 690,
  addonsPriceIls: 150,
  subtotalIls: 840,
  discountIls: 0,
  totalIls: 840,
  selectedAddonItems: [
    {
      addon: SUMMARY_ADDONS[0],
      durationMinutes: 15,
      priceIls: 150,
    },
  ],
};

function findButtonByAriaLabel(
  node: React.ReactNode,
  ariaLabel: string
): React.ReactElement<{ onClick?: () => void }> | null {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findButtonByAriaLabel(child, ariaLabel);
      if (found) return found;
    }
    return null;
  }
  if (!React.isValidElement(node)) return null;
  const props = node.props as { 'aria-label'?: string; children?: React.ReactNode; onClick?: () => void };
  if (node.type === 'button' && props['aria-label'] === ariaLabel) {
    return node as React.ReactElement<{ onClick?: () => void }>;
  }
  return findButtonByAriaLabel(props.children, ariaLabel);
}

describe('OrderSummary add-on remove button', () => {
  beforeEach(() => {
    languageOverride.forceEnglish = true;
  });

  afterEach(() => {
    languageOverride.forceEnglish = false;
  });

  it('omits the remove button when onRemoveAddon is not provided', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        { initialLanguage: 'en', children: null },
        React.createElement(OrderSummary, {
          manifest: SUMMARY_MANIFEST,
          selectedDate: '2026-11-09',
          selectedSlot: SUMMARY_SLOT,
          selectedAddonIds: ['addon-cold-dark'],
          addons: SUMMARY_ADDONS,
          discount: { amountIls: 0, label: '', code: undefined },
          totalIls: 840,
          redeem: null,
          children: null,
        })
      )
    );

    expect(html).not.toContain('aria-label="Remove Cold &amp; Dark Startup"');
  });

  it('renders the remove button when onRemoveAddon is provided and invokes it on click', () => {
    const onRemoveAddon = vi.fn();
    const props = {
      manifest: SUMMARY_MANIFEST,
      selectedDate: '2026-11-09',
      selectedSlot: SUMMARY_SLOT,
      selectedAddonIds: ['addon-cold-dark'],
      addons: SUMMARY_ADDONS,
      onRemoveAddon,
      discount: { amountIls: 0, label: '', code: undefined },
      totalIls: 840,
      redeem: null,
      children: null,
    };

    const html = renderToStaticMarkup(React.createElement(OrderSummary, props));
    expect(html).toContain('aria-label="Remove Cold &amp; Dark Startup"');

    const tree = OrderSummary(props);
    const removeButton = findButtonByAriaLabel(tree, 'Remove Cold & Dark Startup');
    expect(removeButton).not.toBeNull();
    removeButton?.props.onClick?.();
    expect(onRemoveAddon).toHaveBeenCalledTimes(1);
    expect(onRemoveAddon).toHaveBeenCalledWith('addon-cold-dark');
  });
});

// ---------------------------------------------------------------------------
// Customer draft state & checkout prefill
// ---------------------------------------------------------------------------

describe('customer draft state & checkout prefill', () => {
  it('merges authenticated profile fields only where visitor draft fields are empty', () => {
    const seeded = mergeUserContactIntoDraft(
      { fullName: '', email: 'custom@example.com', phone: '', birthDate: '1990-05-15' },
      { fullName: 'Avi Cohen', email: 'profile@example.com', phone: '+972547654321' }
    );
    expect(seeded).toEqual({
      fullName: 'Avi Cohen',
      email: 'custom@example.com',
      phone: '+972547654321',
      birthDate: '1990-05-15',
    });
  });

  it('applies partial customer draft patches without mutating unrelated fields', () => {
    const initial = { fullName: 'Avi Cohen', email: 'avi@example.com', phone: '', birthDate: '' };
    const next = applyCustomerDraftPatch(initial, { phone: '054-765-4321', birthDate: '1990-05-15' });
    expect(next).toEqual({
      fullName: 'Avi Cohen',
      email: 'avi@example.com',
      phone: '054-765-4321',
      birthDate: '1990-05-15',
    });
    expect(mergeUserContactIntoDraft(initial, null)).toBe(initial);
  });

  it('wipes all PII on sign-out and user-switch, emits store changes on patches, and serves EMPTY_DRAFT during SSR', () => {
    // SSR uses getServerSnapshot (always EMPTY_DRAFT, never leaks module-level state)
    function SsrProbe() {
      const { draft } = useCustomerDraft();
      return React.createElement('i', null, JSON.stringify(draft));
    }
    expect(renderToStaticMarkup(React.createElement(SsrProbe))).toBe(
      '<i>{&quot;fullName&quot;:&quot;&quot;,&quot;email&quot;:&quot;&quot;,&quot;phone&quot;:&quot;&quot;,&quot;birthDate&quot;:&quot;&quot;}</i>'
    );

    hookHarness.active = true;
    try {
      const onSeed = vi.fn();
      const renderDraft = () => {
        hookHarness.beginRender();
        const res = useCustomerContactSeed(onSeed);
        hookHarness.flushChangedEffects();
        return res;
      };

      // Initial empty render does not fire onSeed
      let state = renderDraft();
      expect(state.draft).toEqual({ fullName: '', email: '', phone: '', birthDate: '' });
      expect(onSeed).not.toHaveBeenCalled();

      // Sign in as User A -> seeds draft and notifies subscriber
      syncAuthUserToCustomerDraft({ id: 'user-a', fullName: 'Alice Pilot', email: 'alice@example.com', phone: '+972501111111' });
      const notificationsAfterA = hookHarness.storeNotifications;
      expect(notificationsAfterA).toBeGreaterThan(0);
      state = renderDraft();
      expect(state.draft).toEqual({ fullName: 'Alice Pilot', email: 'alice@example.com', phone: '+972501111111', birthDate: '' });
      expect(onSeed).toHaveBeenLastCalledWith({ fullName: 'Alice Pilot', email: 'alice@example.com', phone: '+972501111111' });

      // Patch birthDate + no-op identical patch does not emit redundant notification
      state.updateCustomerDraft({ birthDate: '1990-05-15' });
      const notificationsAfterBirthDate = hookHarness.storeNotifications;
      expect(notificationsAfterBirthDate).toBe(notificationsAfterA + 1);
      state.updateCustomerDraft({ birthDate: '1990-05-15' });
      expect(hookHarness.storeNotifications).toBe(notificationsAfterBirthDate);
      state = renderDraft();
      expect(state.draft.birthDate).toBe('1990-05-15');

      // User switch (User A -> User B) wipes ALL of User A's PII including birthDate & phone
      syncAuthUserToCustomerDraft({ id: 'user-b', fullName: 'Bob Aviator', email: 'bob@example.com' });
      state = renderDraft();
      expect(state.draft).toEqual({ fullName: 'Bob Aviator', email: 'bob@example.com', phone: '', birthDate: '' });

      // Sign-out (User B -> null) wipes ALL PII back to EMPTY_DRAFT
      syncAuthUserToCustomerDraft(null);
      state = renderDraft();
      expect(state.draft).toEqual({ fullName: '', email: '', phone: '', birthDate: '' });
    } finally {
      syncAuthUserToCustomerDraft(null);
      hookHarness.reset();
    }
  });

  it('always sets IL country with empty subdivision/postalCode on Cart V2 and Checkout V1 patches', async () => {
    expect(WIX_DEFAULT_COUNTRY_CODE).toBe('IL');
    const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
    const fetchWithAuth = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), body: JSON.parse(String(init?.body)) });
      return new Response('{}', { status: 200 });
    });

    await patchWixCartCustomerInfo(fetchWithAuth, 'cart-1', {
      firstName: 'Avi',
      lastName: 'Cohen',
      email: 'avi@example.com',
      phone: '+972547654321',
      birthDate: '1990-05-15',
    });
    await patchWixCheckoutShippingContact(fetchWithAuth, 'cart-1', {
      firstName: 'Avi',
      lastName: 'Cohen',
      phone: '+972547654321',
    });

    expect(calls[0]?.body).toMatchObject({
      cart: {
        deliveryInfo: { address: { country: 'IL', subdivision: '', postalCode: '' } },
        paymentInfo: { billingAddress: { country: 'IL', subdivision: '', postalCode: '' } },
        extendedFields: { namespaces: { _user_fields: { form_field: '1990-05-15' } } },
      },
    });
    expect(calls[1]?.body).toEqual({
      checkout: {
        billingInfo: {
          address: { country: 'IL', subdivision: '', postalCode: '' },
          contactDetails: { firstName: 'Avi', lastName: 'Cohen', phone: '+972547654321' },
        },
        shippingInfo: {
          shippingDestination: {
            address: { country: 'IL', subdivision: '', postalCode: '' },
            contactDetails: { firstName: 'Avi', lastName: 'Cohen', phone: '+972547654321' },
          },
        },
      },
    });
  });
});
