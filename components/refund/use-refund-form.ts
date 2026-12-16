'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCustomerContactSeed } from '@/lib/customer/customer-draft';
import {
  REFUND_REASONS_BY_KIND,
  checkEmail,
  checkName,
  checkOrderDate,
  checkOrderReference,
  checkPaidIls,
  checkPhone,
  checkSessionDate,
  checkSessionTime,
  evaluateRefundEligibility,
  hasSessionFields,
  normalizeOrderReference,
  parsePaidIls,
  reasonFitsProduct,
  type RefundEvaluation,
  type RefundProductKind,
  type RefundReason,
} from '@/lib/refund';
import { HONEYPOT_FIELD } from '@/lib/security/honeypot';
import {
  EMPTY_VALUES,
  type BannerKind,
  type FormErrors,
  type OrderLookupState,
  type RefundFormValues,
  type RefundStep,
  type SubmitPhase,
} from './refund-form-types';

const JSON_HEADERS = { 'content-type': 'application/json' };
const DEFAULT_REASON: Record<RefundProductKind, RefundReason> = {
  flight: 'change_of_plans',
  pro_flight: 'change_of_plans',
  voucher: 'gift_voucher',
  voucher_booking: 'change_of_plans',
  subscription: 'subscription',
};

/** A random UUID, with a fallback for browsers that only expose randomUUID in secure contexts. */
function newRequestId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function validateOrderStep(values: RefundFormValues): FormErrors {
  const errors: FormErrors = {};
  const sessionActive = hasSessionFields(values.productKind);
  const found = {
    orderReference: checkOrderReference(values.orderReference),
    orderDate: checkOrderDate(values.orderDate),
    paidIls: checkPaidIls(values.paidIls),
    email: checkEmail(values.email),
    name: checkName(values.name),
    phone: checkPhone(values.phone),
    sessionDate: sessionActive ? checkSessionDate(values.sessionDate) : null,
    sessionTime: sessionActive
      ? checkSessionTime(values.sessionTime) ?? (values.sessionTime && !values.sessionDate ? 'invalid' : null)
      : null,
  } as const;
  for (const [field, code] of Object.entries(found)) if (code) errors[field as keyof FormErrors] = code;
  return errors;
}

/**
 * All state of the refund form: the three steps, live invoice lookup, inline validation,
 * Chapter 4 live eligibility + net refund estimate, and submission.
 */
export function useRefundForm(language: string) {
  const [values, setValues] = useState<RefundFormValues>(EMPTY_VALUES);
  const [step, setStep] = useState<RefundStep>(1);
  const [errors, setErrors] = useState<FormErrors>({});
  const [focusTick, setFocusTick] = useState(0);
  const [lookupState, setLookupState] = useState<OrderLookupState>({ status: 'idle' });
  const [submit, setSubmit] = useState<SubmitPhase>({ phase: 'editing' });
  const [banner, setBanner] = useState<BannerKind>(null);
  const [now, setNow] = useState<Date | null>(null);
  const requestId = useRef<string | null>(null);
  const lookupAbortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);

  const { updateCustomerDraft } = useCustomerContactSeed((contact) => {
    setValues((current) => ({
      ...current,
      name: current.name || contact.fullName,
      email: current.email || contact.email,
      phone: current.phone || contact.phone,
    }));
  });

  // The clock is read in the browser only (pages are prerendered); it refreshes so the 24-hour line moves.
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => {
      clearInterval(timer);
      lookupAbortRef.current?.abort();
    };
  }, []);

  // A link from a confirmation email may carry ?ref=SD-737-... (and optionally ?paid=690).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get('ref') ?? '';
    const paidParam = params.get('paid') ?? '';
    const validRef = checkOrderReference(reference) === null;
    const validPaid = paidParam !== '' && checkPaidIls(paidParam) === null;
    if (!validRef && !validPaid) return;
    setValues((current) => ({
      ...current,
      ...(validRef
        ? {
            orderReference: normalizeOrderReference(reference),
            productKind: reference.toUpperCase().startsWith('SD-VOUCH-') ? 'voucher' : current.productKind,
          }
        : {}),
      ...(validPaid ? { paidIls: paidParam.trim() } : {}),
    }));
  }, []);

  const setField = useCallback(<K extends keyof RefundFormValues>(field: K, value: RefundFormValues[K]) => {
    requestId.current = null; // an edited request is a new request
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
    setBanner(null);
    if (field === 'orderReference' || field === 'orderDate' || field === 'email') {
      lookupAbortRef.current?.abort();
      lookupAbortRef.current = null;
      setLookupState((current) => (current.status === 'idle' ? current : { status: 'idle' }));
    }
    setValues((current) => {
      const next = { ...current, [field]: value };
      if (field === 'productKind' && next.reason && !reasonFitsProduct(next.productKind, next.reason)) next.reason = '';
      if (field === 'purchaseChannel' && value === 'in_person') next.extendedConsumerRight = false;
      return next;
    });
    if (field === 'name') updateCustomerDraft({ fullName: String(value) });
    else if (field === 'email') updateCustomerDraft({ email: String(value) });
    else if (field === 'phone') updateCustomerDraft({ phone: String(value) });
  }, [updateCustomerDraft]);

  const checkEligibility = useCallback(async () => {
    lookupAbortRef.current?.abort();
    lookupAbortRef.current = null;
    const refError = checkOrderReference(values.orderReference);
    const dateEmpty = !values.orderDate.trim();
    const dateError = dateEmpty ? 'required' : checkOrderDate(values.orderDate);
    const emailError = checkEmail(values.email);
    if (refError || dateError || emailError) {
      setErrors((current) => ({
        ...current,
        ...(refError ? { orderReference: refError } : {}),
        ...(dateError ? { orderDate: dateError } : {}),
        ...(emailError ? { email: emailError } : {}),
      }));
      setLookupState({ status: 'need_both' });
      setFocusTick((tick) => tick + 1);
      return;
    }

    const controller = new AbortController();
    lookupAbortRef.current = controller;
    const isStale = () => controller.signal.aborted || lookupAbortRef.current !== controller;
    setLookupState({ status: 'checking' });
    try {
      const response = await fetch('/api/refund-requests/lookup', {
        method: 'POST',
        headers: JSON_HEADERS,
        signal: controller.signal,
        body: JSON.stringify({
          orderReference: normalizeOrderReference(values.orderReference),
          orderDate: values.orderDate.trim(),
          email: values.email.trim(),
        }),
      });
      if (isStale()) return;
      if (!response.ok) {
        setLookupState({ status: 'unavailable' });
        return;
      }
      const body = (await response.json().catch(() => null)) as {
        status?: string; orderNumber?: string; orderDate?: string; paidIls?: number;
        alreadyRefundedIls?: number; alreadyCanceled?: boolean; detectedProductKind?: RefundProductKind | null;
        sessionDate?: string | null; sessionTime?: string | null;
      } | null;
      if (isStale()) return;

      if (body?.status === 'matched' && typeof body.orderNumber === 'string' && typeof body.paidIls === 'number') {
        const matchedPaid = body.paidIls;
        setValues((current) => {
          const nextKind = body.detectedProductKind ?? current.productKind;
          return {
            ...current,
            productKind: nextKind,
            reason: current.reason && !reasonFitsProduct(nextKind, current.reason) ? '' : current.reason,
            paidIls: String(matchedPaid),
            sessionDate: body.sessionDate ?? current.sessionDate,
            sessionTime: body.sessionTime ?? current.sessionTime,
          };
        });
        setLookupState({
          status: 'matched',
          orderNumber: body.orderNumber,
          orderDate: body.orderDate ?? values.orderDate.trim(),
          paidIls: matchedPaid,
          alreadyRefundedIls: typeof body.alreadyRefundedIls === 'number' ? body.alreadyRefundedIls : 0,
          alreadyCanceled: body.alreadyCanceled === true,
        });
        return;
      }
      if (body?.status === 'not_found') { setLookupState({ status: 'not_found' }); return; }
      setLookupState({ status: 'unavailable' });
    } catch {
      if (!isStale()) setLookupState({ status: 'unavailable' });
    } finally {
      if (lookupAbortRef.current === controller) lookupAbortRef.current = null;
    }
  }, [values.orderReference, values.orderDate, values.email]);

  /** The policy's answer for what has been entered so far, or null while there is not enough to say. */
  const evaluation: RefundEvaluation | null = useMemo(() => {
    if (!now) return null;
    const kind = values.productKind;
    const reason = (values.reason || DEFAULT_REASON[kind]) as RefundReason;
    const sessionActive = hasSessionFields(kind);
    const hasDate = sessionActive && checkSessionDate(values.sessionDate) === null && values.sessionDate !== '';
    const alreadyCanceled = lookupState.status === 'matched' && lookupState.alreadyCanceled;
    const needsDate =
      !alreadyCanceled &&
      (kind === 'flight' || kind === 'pro_flight') &&
      reason !== 'centre_fault' &&
      reason !== 'duplicate_payment';
    if (needsDate && !hasDate) return null;
    const time = sessionActive && checkSessionTime(values.sessionTime) === null ? values.sessionTime : '';
    const validOrderDate = values.orderDate && checkOrderDate(values.orderDate) === null ? values.orderDate : null;
    const paidIls = parsePaidIls(values.paidIls);
    return evaluateRefundEligibility({
      productKind: kind,
      purchaseChannel: values.purchaseChannel,
      extendedConsumerRight: values.extendedConsumerRight,
      reason,
      orderDate: validOrderDate,
      paidIls,
      alreadyCanceled,
      sessionDateTime: hasDate ? (time ? `${values.sessionDate}T${time}` : values.sessionDate) : null,
      requestedAt: now,
    });
  }, [
    now,
    values.productKind,
    values.purchaseChannel,
    values.extendedConsumerRight,
    values.reason,
    values.orderDate,
    values.paidIls,
    values.sessionDate,
    values.sessionTime,
    lookupState,
  ]);

  const goBack = useCallback(() => setStep((current) => (current > 1 ? ((current - 1) as RefundStep) : current)), []);

  const goNext = useCallback(() => {
    if (step === 1) {
      const found = validateOrderStep(values);
      if (Object.keys(found).length > 0) {
        setErrors(found);
        setFocusTick((tick) => tick + 1);
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!values.reason) {
        setErrors({ reason: 'required' });
        setFocusTick((tick) => tick + 1);
        return;
      }
      setStep(3);
    }
  }, [step, values]);

  const send = useCallback(async () => {
    if (inFlightRef.current) return;
    const missing: FormErrors = {};
    if (!values.acceptedTruth) missing.acceptedTruth = 'required';
    if (!values.acceptedRules) missing.acceptedRules = 'required';
    if (Object.keys(missing).length > 0) {
      setErrors(missing);
      setFocusTick((tick) => tick + 1);
      return;
    }
    inFlightRef.current = true;
    requestId.current ??= newRequestId();
    setBanner(null);
    setSubmit({ phase: 'sending' });
    const sessionActive = hasSessionFields(values.productKind);
    const paidAmount = parsePaidIls(values.paidIls);
    try {
      const response = await fetch('/api/refund-requests', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({
          clientRequestId: requestId.current,
          language,
          productKind: values.productKind,
          purchaseChannel: values.purchaseChannel,
          extendedConsumerRight: values.purchaseChannel === 'distance' ? values.extendedConsumerRight : false,
          orderReference: normalizeOrderReference(values.orderReference),
          orderDate: values.orderDate || undefined,
          paidIls: paidAmount ?? undefined,
          contactName: values.name.trim(),
          email: values.email.trim(),
          phone: values.phone.trim(),
          sessionDate: sessionActive && values.sessionDate ? values.sessionDate : undefined,
          sessionTime: sessionActive && values.sessionDate && values.sessionTime ? values.sessionTime : undefined,
          reason: values.reason,
          message: values.message.trim() || undefined,
          acceptedTruth: true,
          acceptedRules: true,
          [HONEYPOT_FIELD]: values[HONEYPOT_FIELD],
        }),
      });
      const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
      if (response.status === 201 && body && typeof body.reference === 'string') {
        const evaluationBody = (body.evaluation ?? {}) as { urgent?: boolean };
        setSubmit({
          phase: 'done',
          receipt: {
            reference: body.reference,
            receivedAt: String(body.receivedAt ?? new Date().toISOString()),
            duplicate: body.duplicate === true,
            acknowledged: body.acknowledged === true,
            urgent: evaluationBody.urgent === true,
          },
        });
        return;
      }
      if (response.status === 503) {
        setSubmit({ phase: 'unavailable' });
        return;
      }
      setSubmit({ phase: 'editing' });
      setBanner(response.status === 429 ? 'rateLimited' : response.status === 400 ? 'invalid' : 'server');
    } catch {
      setSubmit({ phase: 'editing' });
      setBanner('network');
    } finally {
      inFlightRef.current = false;
    }
  }, [values, language]);

  const reset = useCallback(() => {
    lookupAbortRef.current?.abort();
    lookupAbortRef.current = null;
    requestId.current = null;
    setValues(EMPTY_VALUES);
    setLookupState({ status: 'idle' });
    setErrors({});
    setBanner(null);
    setSubmit({ phase: 'editing' });
    setStep(1);
  }, []);

  const backToForm = useCallback(() => setSubmit({ phase: 'editing' }), []);

  return {
    values,
    setField,
    step,
    errors,
    focusTick,
    lookupState,
    checkEligibility,
    evaluation,
    reasons: REFUND_REASONS_BY_KIND[values.productKind],
    submit,
    banner,
    goBack,
    goNext,
    send,
    reset,
    backToForm,
  };
}

export type RefundForm = ReturnType<typeof useRefundForm>;
