'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCustomerContactSeed } from '@/lib/customer/customer-draft';
import {
  REFUND_REASONS_BY_KIND,
  checkEmail,
  checkOrderDate,
  checkOrderReference,
  checkPaidIls,
  checkSessionDate,
  checkSessionTime,
  normalizeOrderReference,
  type RefundEvaluation,
} from '@/lib/refund';
import {
  applyFieldChange,
  applyOrderLookupMatch,
  buildMatchedLookupState,
  buildRefundSubmitPayload,
  evaluateRefundForm,
  parseRefundSubmitResponse,
  type OrderLookupResponseBody,
} from './refund-form-helpers';
import {
  EMPTY_VALUES,
  newRequestId,
  validateOrderStep,
  type BannerKind,
  type FormErrors,
  type OrderLookupState,
  type RefundFormValues,
  type RefundStep,
  type SubmitPhase,
} from './refund-form-types';

const JSON_HEADERS = { 'content-type': 'application/json' };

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

  // A link from a confirmation email or dashboard may carry ?ref=SD-737-..., ?paid=690, ?intent=reschedule, ?date=, ?time=.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get('ref') ?? '';
    const paidParam = params.get('paid') ?? '';
    const intentParam = params.get('intent') ?? '';
    const dateParam = params.get('date') ?? '';
    const timeParam = params.get('time') ?? '';
    const validRef = checkOrderReference(reference) === null;
    const validPaid = paidParam !== '' && checkPaidIls(paidParam) === null;
    const validIntent = intentParam === 'reschedule' || intentParam === 'cancel';
    const validDate = dateParam !== '' && checkSessionDate(dateParam) === null;
    const validTime = timeParam !== '' && checkSessionTime(timeParam) === null;
    if (!validRef && !validPaid && !validIntent && !validDate && !validTime) return;
    setValues((current) => ({
      ...current,
      ...(validIntent ? { intent: intentParam } : {}),
      ...(validRef
        ? {
            orderReference: normalizeOrderReference(reference),
            productKind: /^(?:SDGC-|SD-VOUCH-)/i.test(reference) ? 'voucher' : current.productKind,
          }
        : {}),
      ...(validPaid ? { paidIls: paidParam.trim() } : {}),
      ...(validDate ? { sessionDate: dateParam.trim() } : {}),
      ...(validTime ? { sessionTime: timeParam.trim() } : {}),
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
    setValues((current) => applyFieldChange(current, field, value));
    if (field === 'name') updateCustomerDraft({ fullName: String(value) });
    else if (field === 'email') updateCustomerDraft({ email: String(value) });
    else if (field === 'phone') updateCustomerDraft({ phone: String(value) });
  }, [updateCustomerDraft]);

  const checkEligibility = useCallback(async () => {
    lookupAbortRef.current?.abort();
    lookupAbortRef.current = null;
    const refError = !normalizeOrderReference(values.orderReference) ? 'required' : checkOrderReference(values.orderReference);
    const dateError = !values.orderDate.trim() ? 'required' : checkOrderDate(values.orderDate);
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
      const body = (await response.json().catch(() => null)) as OrderLookupResponseBody | null;
      if (isStale()) return;

      if (body?.status === 'matched' && typeof body.orderNumber === 'string' && typeof body.paidIls === 'number') {
        const matchedPaid = body.paidIls;
        setValues((current) => applyOrderLookupMatch(current, body, matchedPaid));
        setLookupState(buildMatchedLookupState({ ...body, orderNumber: body.orderNumber }, values.orderDate.trim(), matchedPaid));
        return;
      }
      setLookupState({ status: body?.status === 'not_found' ? 'not_found' : 'unavailable' });
    } catch {
      if (!isStale()) setLookupState({ status: 'unavailable' });
    } finally {
      if (lookupAbortRef.current === controller) lookupAbortRef.current = null;
    }
  }, [values.orderReference, values.orderDate, values.email]);

  /** The policy's answer for what has been entered so far, or null while there is not enough to say. */
  const evaluation: RefundEvaluation | null = useMemo(
    () => evaluateRefundForm(values, lookupState, now),
    [values, lookupState, now]
  );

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
    try {
      const response = await fetch('/api/refund-requests', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify(buildRefundSubmitPayload(values, requestId.current, language)),
      });
      const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
      const result = parseRefundSubmitResponse(response.status, body);
      setSubmit(result.submit);
      if (result.banner) setBanner(result.banner);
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
