'use client';

import type { GroundSchoolCopy } from '@/lib/ground-school/copy/types';
import type { GroundSchoolModality, GroundSchoolPathway } from '@/types';

export interface GroundSchoolStudentValues {
  fullName: string;
  email: string;
  phone: string;
  pathway: GroundSchoolPathway;
  modality: GroundSchoolModality;
}

interface GroundSchoolStudentFieldsProps {
  fieldId: string;
  copy: GroundSchoolCopy;
  values: GroundSchoolStudentValues;
  onChange: <Key extends keyof GroundSchoolStudentValues>(
    key: Key,
    value: GroundSchoolStudentValues[Key]
  ) => void;
}

const INPUT_CLASS_NAME =
  'min-h-12 w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 text-base text-white outline-none transition-colors focus:border-sky-400 focus-visible:ring-2 focus-visible:ring-sky-400/30';

export function GroundSchoolStudentFields({
  fieldId,
  copy,
  values,
  onChange,
}: GroundSchoolStudentFieldsProps) {
  return (
    <>
      <div className="grid min-w-0 gap-4 sm:grid-cols-2">
        <label className="grid min-w-0 gap-1.5 text-sm font-medium text-slate-100" htmlFor={`${fieldId}-name`}>
          {copy.formName}
          <input
            id={`${fieldId}-name`}
            name="fullName"
            value={values.fullName}
            onChange={(event) => onChange('fullName', event.target.value)}
            autoComplete="name"
            required
            maxLength={120}
            className={INPUT_CLASS_NAME}
          />
        </label>
        <label className="grid min-w-0 gap-1.5 text-sm font-medium text-slate-100" htmlFor={`${fieldId}-email`}>
          {copy.formEmail}
          <input
            id={`${fieldId}-email`}
            name="email"
            type="email"
            inputMode="email"
            value={values.email}
            onChange={(event) => onChange('email', event.target.value)}
            autoComplete="email"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            required
            maxLength={254}
            dir="ltr"
            className={INPUT_CLASS_NAME}
          />
        </label>
      </div>

      <label className="grid min-w-0 gap-1.5 text-sm font-medium text-slate-100" htmlFor={`${fieldId}-phone`}>
        {copy.formPhone}
        <input
          id={`${fieldId}-phone`}
          name="phone"
          type="tel"
          inputMode="tel"
          value={values.phone}
          onChange={(event) => onChange('phone', event.target.value)}
          autoComplete="tel"
          required
          minLength={6}
          maxLength={32}
          dir="ltr"
          placeholder="+972-50-000-0000"
          className={`${INPUT_CLASS_NAME} placeholder:text-slate-500`}
        />
      </label>

      <div className="grid min-w-0 gap-4 sm:grid-cols-2">
        <label className="grid min-w-0 gap-1.5 text-sm font-medium text-slate-100" htmlFor={`${fieldId}-pathway`}>
          {copy.formPathway}
          <select
            id={`${fieldId}-pathway`}
            name="pathway"
            value={values.pathway}
            onChange={(event) => onChange('pathway', event.target.value as GroundSchoolPathway)}
            className={INPUT_CLASS_NAME}
          >
            {(Object.keys(copy.pathwayOptions) as GroundSchoolPathway[]).map((pathway) => (
              <option key={pathway} value={pathway}>
                {copy.pathwayOptions[pathway]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 gap-1.5 text-sm font-medium text-slate-100" htmlFor={`${fieldId}-modality`}>
          {copy.formModality}
          <select
            id={`${fieldId}-modality`}
            name="modality"
            value={values.modality}
            onChange={(event) => onChange('modality', event.target.value as GroundSchoolModality)}
            className={INPUT_CLASS_NAME}
          >
            {(Object.keys(copy.modalityOptions) as GroundSchoolModality[]).map((modality) => (
              <option key={modality} value={modality}>
                {copy.modalityOptions[modality]}
              </option>
            ))}
          </select>
        </label>
      </div>
    </>
  );
}
