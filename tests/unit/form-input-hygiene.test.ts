import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT, literalTexts, parseSource, sourceFiles, walk } from './_support/source';

interface InputAttrs {
  attrs: Map<string, ts.JsxAttributeValue | undefined>;
}

/** Extracts every `<input ...>` element in a TSX file as an attribute map using the TypeScript AST. */
function jsxInputs(repoRelativeFile: string): InputAttrs[] {
  const source = parseSource(path.join(REPO_ROOT, repoRelativeFile));
  const inputs: InputAttrs[] = [];
  walk(source, (node) => {
    if (!(ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))) return;
    if (!ts.isIdentifier(node.tagName) || node.tagName.text !== 'input') return;
    const attrs = new Map<string, ts.JsxAttributeValue | undefined>();
    for (const prop of node.attributes.properties) {
      if (ts.isJsxAttribute(prop) && ts.isIdentifier(prop.name)) {
        attrs.set(prop.name.text, prop.initializer);
      }
    }
    inputs.push({ attrs });
  });
  return inputs;
}

function stringAttr(input: InputAttrs, name: string): string | undefined {
  const init = input.attrs.get(name);
  if (!init) return undefined;
  if (ts.isStringLiteral(init)) return init.text;
  if (ts.isJsxExpression(init) && init.expression) {
    if (ts.isStringLiteral(init.expression) || ts.isNoSubstitutionTemplateLiteral(init.expression)) {
      return init.expression.text;
    }
  }
  return undefined;
}

function exprAttr(input: InputAttrs, name: string): string | undefined {
  const init = input.attrs.get(name);
  if (init && ts.isJsxExpression(init) && init.expression) {
    return init.expression.getText().trim();
  }
  return undefined;
}

function idEndsWith(input: InputAttrs, suffix: string): boolean {
  const init = input.attrs.get('id');
  if (!init) return false;
  if (ts.isStringLiteral(init)) return init.text.endsWith(suffix);
  if (ts.isJsxExpression(init) && init.expression) {
    if (ts.isStringLiteral(init.expression) || ts.isNoSubstitutionTemplateLiteral(init.expression)) {
      return init.expression.text.endsWith(suffix);
    }
    if (ts.isTemplateExpression(init.expression)) {
      const lastSpan = init.expression.templateSpans.at(-1);
      return Boolean(lastSpan && lastSpan.literal.text.endsWith(suffix));
    }
  }
  return false;
}

/** Every contact field the visitor types is announced to the browser, so autofill can fill it. */
const CONTACT_FIELDS: Array<{ file: string; idSuffix: string; name: string; autoComplete: string }> = [
  { file: 'components/booking/PilotManifestForm.tsx', idSuffix: '-pilot-name', name: 'pilotName', autoComplete: 'name' },
  { file: 'components/booking/PilotManifestForm.tsx', idSuffix: '-pilot-email', name: 'pilotEmail', autoComplete: 'email' },
  { file: 'components/booking/PilotManifestForm.tsx', idSuffix: '-pilot-phone', name: 'pilotPhone', autoComplete: 'tel' },
  { file: 'app/(public)/workshops/page.tsx', idSuffix: '-company', name: 'companyName', autoComplete: 'organization' },
  { file: 'app/(public)/workshops/page.tsx', idSuffix: '-contact', name: 'contactName', autoComplete: 'name' },
  { file: 'app/(public)/workshops/page.tsx', idSuffix: '-email', name: 'email', autoComplete: 'email' },
  { file: 'app/(public)/workshops/page.tsx', idSuffix: '-phone', name: 'phone', autoComplete: 'tel' },
];

describe('contact fields announce themselves to browser autofill', () => {
  for (const field of CONTACT_FIELDS) {
    it(`${field.file} ${field.idSuffix} carries name and autoComplete`, () => {
      const input = jsxInputs(field.file).find((el) => idEndsWith(el, field.idSuffix));
      expect(input, `an <input> with id ending ${field.idSuffix}`).toBeDefined();
      expect(stringAttr(input!, 'name')).toBe(field.name);
      expect(stringAttr(input!, 'autoComplete')).toBe(field.autoComplete);
    });
  }
});

describe('inputs name themselves and tell the browser what they hold', () => {
  it('the blog search has an accessible name beyond its placeholder, a mobile search key and no autofill', () => {
    const input = jsxInputs('components/blog/BlogIndexView.tsx').find((el) => stringAttr(el, 'type') === 'search');
    expect(input, 'an <input type="search">').toBeDefined();
    expect(exprAttr(input!, 'aria-label')).toBe('copy.searchPlaceholder');
    expect(stringAttr(input!, 'enterKeyHint')).toBe('search');
    expect(stringAttr(input!, 'autoComplete')).toBe('off');
    expect(stringAttr(input!, 'name')).toBe('q');
  });

  it("the offers calculator's birth date is announced as a birthday, its flight date is not", () => {
    const inputs = jsxInputs('components/offers/BirthdayCalculator.tsx');
    const birth = inputs.find((el) => stringAttr(el, 'data-birthday-input') === 'birth');
    const flight = inputs.find((el) => stringAttr(el, 'data-birthday-input') === 'flight');
    expect(birth).toBeDefined();
    expect(flight).toBeDefined();
    expect(stringAttr(birth!, 'autoComplete')).toBe('bday');
    expect(flight!.attrs.has('autoComplete')).toBe(false);
  });
});

describe('the refund form announces its contact fields by name as well as by autocomplete token', () => {
  it.each([
    ['email', 'email'],
    ['name', 'name'],
    ['tel', 'phone'],
  ])('the %s field is named %s', (autoComplete, name) => {
    const input = jsxInputs('components/refund/OrderStep.tsx').find(
      (el) => stringAttr(el, 'autoComplete') === autoComplete
    );
    expect(input, `an <input autoComplete="${autoComplete}">`).toBeDefined();
    expect(stringAttr(input!, 'name')).toBe(name);
  });
});

describe("the gift voucher's recipient is a different person from the sender", () => {
  // Chrome ignores autocomplete="off" when it fills a saved profile, and with two name/email pairs on one
  // form it filled the profile email into the recipient and left the sender's email and phone empty. A
  // separate autofill section keeps the visitor's own details on the sender fields.
  it.each([
    ['recipientName', 'section-recipient name'],
    ['recipientEmail', 'section-recipient email'],
  ])('%s sits in its own autofill section', (name, token) => {
    const input = jsxInputs('app/(public)/vouchers/page.tsx').find((el) => stringAttr(el, 'name') === name);
    expect(input, `an <input name="${name}">`).toBeDefined();
    expect(stringAttr(input!, 'autoComplete')).toBe(token);
  });

  it('the sender fields stay on the plain tokens so the visitor details land there', () => {
    const tokens = new Set(
      jsxInputs('components/vouchers/VoucherSenderFields.tsx')
        .map((el) => stringAttr(el, 'autoComplete'))
        .filter((v): v is string => Boolean(v))
    );
    for (const token of ['name', 'email', 'tel']) {
      expect(tokens.has(token)).toBe(true);
    }
  });
});

describe('page height follows the visible viewport', () => {
  it('no page uses min-h-screen, which is the large viewport and scrolls short pages under a phone toolbar', () => {
    const offenders = sourceFiles('app', 'components')
      .filter((file) => file.endsWith('.tsx'))
      .filter((file) => literalTexts(parseSource(file)).some((text) => /\bmin-h-screen\b/.test(text)))
      .map((file) => path.relative(REPO_ROOT, file));
    expect(offenders).toEqual([]);
  });
});
