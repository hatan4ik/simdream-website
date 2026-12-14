'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, LogIn, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import type { Language } from '@/lib/i18n/translations';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/lib/auth/auth-context';
import { isWixBrowserClientConfigured } from '@/lib/wix/member-client-config';
import { wixSubscriptionBookingPackageForPlan, type WixSubscriptionBookingPackageId } from '@/lib/wix/subscription-redemption';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';

/** The `/book?package=` slug of the package a Wix plan redeems against (consumer or PRO). */
function bookingSlugFor(packageId: WixSubscriptionBookingPackageId): string {
  return SIMULATOR_PACKAGES.find((pkg) => pkg.id === packageId)?.slug ?? 'captains-command-60';
}

interface MemberCopy {
  eyebrow: string;
  title: string;
  signedOut: string;
  signedIn: string;
  signIn: string;
  signOut: string;
  loading: string;
  noActive: string;
  exploreTracks: string;
  active: string;
  redeem: string;
  signInFailed: string;
  loadFailed: string;
}

const COPY: Record<Language, MemberCopy> = {
  en: {
    eyebrow: 'SIM DREAM MEMBERS',
    title: 'Your flight track deck',
    signedOut: 'Sign in or create a member account before buying a flight track or booking one of its flights.',
    signedIn: 'Your active SimDream flight tracks are shown below. Membership is required to buy a track and to book its flights.',
    signIn: 'Sign in or create account',
    signOut: 'Sign out',
    loading: 'Loading your flight tracks…',
    noActive: 'No active flight tracks yet.',
    exploreTracks: 'Explore Flight Tracks',
    active: 'Active',
    redeem: 'Book an included flight',
    signInFailed: 'We could not open member sign-in. Please try again.',
    loadFailed: 'Could not load your flight tracks right now. Please refresh or sign in again.',
  },
  he: {
    eyebrow: 'חברי SIM DREAM',
    title: 'לוח הטיסות של המסלול שלכם',
    signedOut: 'התחברו או צרו חשבון חבר לפני רכישת מסלול טיסה או תיאום טיסה הכלולה בו.',
    signedIn: 'מסלולי הטיסה הפעילים שלכם ב-SimDream מופיעים למטה. נדרשת חברות לרכישת מסלול ולתיאום הטיסות שבו.',
    signIn: 'התחברות או יצירת חשבון',
    signOut: 'התנתקות',
    loading: 'טוענים את מסלולי הטיסה שלכם…',
    noActive: 'עדיין אין מסלולי טיסה פעילים.',
    exploreTracks: 'למסלולי הטיסה',
    active: 'פעיל',
    redeem: 'תיאום טיסה הכלולה במסלול',
    signInFailed: 'לא ניתן היה לפתוח את התחברות החברים. נסו שוב.',
    loadFailed: 'לא ניתן לטעון כרגע את מסלולי הטיסה שלכם. רעננו את העמוד או התחברו מחדש.',
  },
  ru: {
    eyebrow: 'УЧАСТНИКИ SIM DREAM',
    title: 'Ваш кабинет лётной программы',
    signedOut: 'Войдите или создайте аккаунт участника перед покупкой лётной программы или бронированием её полётов.',
    signedIn: 'Ниже показаны ваши активные лётные программы SimDream. Учётная запись нужна для покупки программы и бронирования её полётов.',
    signIn: 'Войти или создать аккаунт',
    signOut: 'Выйти',
    loading: 'Загружаем ваши лётные программы…',
    noActive: 'Активных лётных программ пока нет.',
    exploreTracks: 'Смотреть абонементы',
    active: 'Активна',
    redeem: 'Забронировать включённый полёт',
    signInFailed: 'Не удалось открыть вход в аккаунт. Попробуйте ещё раз.',
    loadFailed: 'Не удалось загрузить ваши лётные программы. Обновите страницу или войдите снова.',
  },
  fr: {
    eyebrow: 'MEMBRES SIM DREAM',
    title: 'Votre espace parcours de vol',
    signedOut: 'Connectez-vous ou créez un compte membre avant d’acheter un parcours de vol ou de réserver l’un de ses vols.',
    signedIn: 'Vos parcours de vol SimDream actifs sont affichés ci-dessous. Un compte membre est requis pour acheter un parcours et réserver ses vols.',
    signIn: 'Se connecter ou créer un compte',
    signOut: 'Se déconnecter',
    loading: 'Chargement de vos parcours de vol…',
    noActive: 'Aucun parcours de vol actif pour le moment.',
    exploreTracks: 'Découvrir les parcours',
    active: 'Actif',
    redeem: 'Réserver un vol inclus',
    signInFailed: 'Impossible d’ouvrir la connexion membre. Veuillez réessayer.',
    loadFailed: 'Impossible de charger vos parcours de vol pour le moment. Actualisez ou reconnectez-vous.',
  },
  ar: {
    eyebrow: 'أعضاء SIM DREAM',
    title: 'لوحة مسار الطيران الخاصة بكم',
    signedOut: 'سجّلوا الدخول أو أنشئوا حساب عضو قبل شراء مسار طيران أو حجز إحدى رحلاته.',
    signedIn: 'تظهر مسارات طيران SimDream النشطة أدناه. العضوية مطلوبة لشراء المسار وحجز رحلاته.',
    signIn: 'تسجيل الدخول أو إنشاء حساب',
    signOut: 'تسجيل الخروج',
    loading: 'جارٍ تحميل مسارات الطيران الخاصة بكم…',
    noActive: 'لا توجد مسارات طيران نشطة بعد.',
    exploreTracks: 'استكشف مسارات الطيران',
    active: 'نشط',
    redeem: 'حجز رحلة مشمولة',
    signInFailed: 'تعذر فتح تسجيل دخول الأعضاء. يرجى المحاولة مرة أخرى.',
    loadFailed: 'تعذر تحميل مسارات الطيران الخاصة بكم الآن. حدّثوا الصفحة أو سجّلوا الدخول مجدداً.',
  },
  es: {
    eyebrow: 'MIEMBROS DE SIM DREAM',
    title: 'Tu panel de programas de vuelo',
    signedOut: 'Inicia sesión o crea una cuenta de miembro antes de comprar un programa de vuelo o reservar uno de sus vuelos.',
    signedIn: 'A continuación se muestran tus programas de vuelo activos en SimDream. Se requiere membresía para comprar un programa y reservar sus vuelos.',
    signIn: 'Iniciar sesión o crear cuenta',
    signOut: 'Cerrar sesión',
    loading: 'Cargando tus programas de vuelo…',
    noActive: 'Todavía no tienes programas de vuelo activos.',
    exploreTracks: 'Ver programas de vuelo',
    active: 'Activo',
    redeem: 'Reservar un vuelo incluido',
    signInFailed: 'No pudimos abrir el inicio de sesión de miembros. Inténtalo de nuevo.',
    loadFailed: 'No pudimos cargar tus programas de vuelo ahora mismo. Actualiza o vuelve a iniciar sesión.',
  },
  de: {
    eyebrow: 'SIM DREAM MITGLIEDER',
    title: 'Ihre Flugprogramm-Übersicht',
    signedOut: 'Melden Sie sich an oder erstellen Sie ein Mitgliedskonto, bevor Sie ein Flugprogramm kaufen oder einen der enthaltenen Flüge buchen.',
    signedIn: 'Ihre aktiven SimDream-Flugprogramme werden unten angezeigt. Für den Kauf eines Programms und die Buchung der enthaltenen Flüge ist eine Mitgliedschaft erforderlich.',
    signIn: 'Anmelden oder Konto erstellen',
    signOut: 'Abmelden',
    loading: 'Ihre Flugprogramme werden geladen…',
    noActive: 'Noch keine aktiven Flugprogramme.',
    exploreTracks: 'Flugpakete ansehen',
    active: 'Aktiv',
    redeem: 'Inklusivflug buchen',
    signInFailed: 'Die Mitgliederanmeldung konnte nicht geöffnet werden. Bitte versuchen Sie es erneut.',
    loadFailed: 'Ihre Flugprogramme konnten gerade nicht geladen werden. Bitte neu laden oder erneut anmelden.',
  },
};

interface SubscriptionOrder {
  id: string;
  name: string;
  bookingPackageId: WixSubscriptionBookingPackageId | null;
}

interface WixMemberSubscriptionPanelProps {
  language: Language;
  /** Compact layout for `/dashboard` (omits duplicate Sign Out button, member name & signup blurb). */
  compact?: boolean;
}

function isActiveOrder(status: string): boolean {
  return status === 'ACTIVE';
}

export function WixMemberSubscriptionPanel({ language, compact = false }: WixMemberSubscriptionPanelProps) {
  const copy = COPY[language] ?? COPY.en;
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
                name: order.planName ?? 'SimDream subscription',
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
          <ul className="space-y-2">
            {orders.map((order) => (
              <li key={order.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <span className="min-w-0 flex-1 font-medium truncate">{order.name}</span>
                <span className="text-xs font-semibold text-emerald-400">{copy.active}</span>
                {order.bookingPackageId && (
                  <Link
                    href={localHref(`/book?package=${bookingSlugFor(order.bookingPackageId)}&subscription=wix`)}
                    className="shrink-0 text-xs font-semibold text-sky-400 hover:underline"
                  >
                    {copy.redeem}
                  </Link>
                )}
              </li>
            ))}
          </ul>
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
          <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-sky-300">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{copy.eyebrow}</span>
          </div>
          <h2 id="flight-deck-heading" className="text-xl font-semibold text-white">{copy.title}</h2>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
            {signedIn ? copy.signedIn : copy.signedOut}
          </p>
        </div>

        {loading ? null : signedIn ? (
          <Button variant="outline" onClick={logout}>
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
            <ul className="space-y-2">
              {orders.map((order) => (
                <li key={order.id} className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-sm text-slate-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{order.name}</span>
                  <span className="text-xs text-emerald-300">{copy.active}</span>
                  {order.bookingPackageId && (
                    <Link
                      href={localHref(`/book?package=${bookingSlugFor(order.bookingPackageId)}&subscription=wix`)}
                      className="shrink-0 text-xs font-semibold text-sky-300 hover:text-sky-200 hover:underline"
                    >
                      {copy.redeem}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          ) : errorMessage ? null : (
            <p className="text-sm text-slate-400">{copy.noActive}</p>
          )}
        </div>
      ) : null}
    </section>
  );
}
