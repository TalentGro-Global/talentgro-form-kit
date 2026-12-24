# @talentgro/form-kit

The one form kit for every TalentGro site and portal: text boxes, pickers,
phone, date, file, coupon, OTP, cards, the send button and the thanks screen,
in the look approved on 11 Dec 2026.

It is screen code only. No data, no API calls, no secrets, no lead payloads:
each app sends its own form data. The rules every form follows are in
[RULES.md](./RULES.md).

The source is public so that npm can build and sign every release on GitHub
Actions (npm trusted publishing with provenance). All rights reserved: see
[LICENSE](./LICENSE).

## Install

```bash
pnpm add @talentgro/form-kit
```

The app must also have these (the kit uses the app's copy):
`react` and `react-dom` 19.2+, `@base-ui/react` 1.6+, `@hugeicons/react` 1.1.7+,
`@hugeicons/core-free-icons` 4.2.1+.

## The three imports

```tsx
// 1. The components
import { KitCard, KitTextInput, KitEmailHint, FormKitProvider } from "@talentgro/form-kit";

// 2. The colours and tokens (once, in the root layout or global CSS)
import "@talentgro/form-kit/styles.css";

// 3. Email checks, also usable outside the kit (server code too)
import { emailSpamMessage, suggestEmail } from "@talentgro/form-kit/email-validation";
```

## Tailwind 4: let Tailwind see the kit's classes

The kit is styled with Tailwind classes. Tailwind does not read
`node_modules` by itself, so add one line to the app's main CSS file, next to
`@import "tailwindcss";`. The path is relative to that CSS file:

```css
@source "../node_modules/@talentgro/form-kit/dist";
```

Without it the forms render without their styles.

## The provider: errors and links, the app's way

The kit never imports Sentry or Next.js. Wrap the app (or one form) once:

```tsx
"use client";
import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { FormKitProvider } from "@talentgro/form-kit";

export function FormKitSetup({ children }: { children: React.ReactNode }) {
  return (
    <FormKitProvider
      reportError={(error, context) => Sentry.captureException(error, context)}
      linkComponent={Link}
    >
      {children}
    </FormKitProvider>
  );
}
```

- `reportError(error, context)`: called when something inside the kit fails
  (PIN code lookup, coupon check, file check, send, confetti). `context` is
  `{ tags: { component: "kit-coupon" } }`, the shape Sentry takes.
- `linkComponent`: used for the Privacy Policy and Refund Policy links.

With no provider, errors go to `console.error` (never swallowed) and links are a
plain `<a>`.

## Work on it

```bash
pnpm install
pnpm build       # tsc into dist/, copies the CSS, checks imports
pnpm test
pnpm typecheck
pnpm lint
```

`build` fails if any file imports something only one app has (`~/`, `@/`,
`next/`, `@sentry/`, another `@talentgro/` package): those never reach npm.

Every pull request runs the same checks (`.github/workflows/ci.yml`).

## A second package here: @talentgro/data-grid

`packages/data-grid` holds `@talentgro/data-grid`, the shared table for every
TalentGro product. The repo is a pnpm workspace: the form kit stays at the
root, unchanged. See [packages/data-grid/README.md](./packages/data-grid/README.md).
CI checks both packages; the publish workflow asks which one to publish.

## Release

1. Change the kit and bump `"version"` in `package.json` (see below).
2. Open a PR, wait for green, merge into `main`.
3. GitHub, Actions, **Publish to npm**, Run workflow (on `main`), package
   `form-kit` (or `data-grid` for the table package). It builds,
   tests, packs, checks that npm still trusts the workflow, then publishes with
   provenance. If that version is already on npm it stops with a clear message
   and publishes nothing (the trust check still runs, so a run on an unchanged
   version is a safe way to test the npm link).
4. In each app: `pnpm add @talentgro/form-kit@<new version>`.

npm trusts exactly one workflow: repo `TalentGro-Global/talentgro-form-kit`,
file `publish.yml`, no environment (npmjs.com, the package's Settings, Trusted
Publisher). There is no npm token anywhere.

Which number to bump (semver):

- `0.1.0` to `0.1.1` (patch): a fix, nothing changes for the apps.
- `0.1.0` to `0.2.0` (minor): something new, every app still works unchanged.
- `1.0.0` to `2.0.0` (major): a change that breaks an app (a removed or renamed
  component or prop, a changed token). While the version starts with `0.`, a
  breaking change bumps the middle number instead.

Never put a key, a URL with a secret, or business rules in this package:
anyone can read it.
