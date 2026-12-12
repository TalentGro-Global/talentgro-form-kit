"use client";

/**
 * What each app hands the kit: how to report an error, and which link to use.
 *
 * The kit is shared by talentg.io, the portals and the CRM, so it cannot
 * import any one app's Sentry setup or router. Each app wraps its forms once:
 *
 *   <FormKitProvider reportError={(e, c) => Sentry.captureException(e, c)} linkComponent={Link}>
 *
 * With no provider the kit still works: errors go to `console.error` (never
 * swallowed) and links are a plain `<a>`.
 *
 * @module form-kit/kit-provider
 */
import { createContext, useCallback, useContext, useInsertionEffect, useMemo, useRef } from "react";

/** Extra facts sent with an error. The kit sends `{ tags: { component } }`, the same shape Sentry takes. */
export interface FormKitErrorContext {
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
}

/** Called when something inside the kit fails (a lookup, an upload check, a send). */
export type FormKitReportError = (error: unknown, context?: FormKitErrorContext) => void;

/** The props the kit passes to a link: an `<a>`'s props with a string `href`. */
export type FormKitLinkProps = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string; children?: React.ReactNode };

/** A link the app owns, for example Next's `Link`. */
export type FormKitLinkComponent = React.ComponentType<FormKitLinkProps>;

export interface FormKitSettings {
  reportError: FormKitReportError;
  linkComponent: FormKitLinkComponent;
}

/** With no provider: log the error so it is never lost. */
export const defaultReportError: FormKitReportError = (error, context) => {
  console.error("[form-kit]", error, context);
};

/** With no provider: a plain `<a>`. */
export function DefaultKitLink({ href, children, ...rest }: FormKitLinkProps): React.JSX.Element {
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  );
}

const DEFAULTS: FormKitSettings = { reportError: defaultReportError, linkComponent: DefaultKitLink };

const FormKitContext = createContext<FormKitSettings>(DEFAULTS);

export interface FormKitProviderProps {
  /** For example `(error, context) => Sentry.captureException(error, context)`. Default: `console.error`. */
  reportError?: FormKitReportError;
  /** For example Next's `Link`. Default: a plain `<a>`. */
  linkComponent?: FormKitLinkComponent;
  children?: React.ReactNode;
}

/** Wrap an app (or one form) once so the kit reports errors and links the app's way. */
export function FormKitProvider({ reportError, linkComponent, children }: FormKitProviderProps): React.JSX.Element {
  // Apps often pass `reportError` as an inline arrow, a new function on every
  // render. The kit's effects list `reportError` as a dependency (the thanks
  // confetti, the send guard), so a changing function would re-run them and,
  // for example, fire the confetti again. Keep one stable function that always
  // calls the app's latest reporter.
  const latestReport = useRef<FormKitReportError | undefined>(reportError);
  useInsertionEffect(() => {
    latestReport.current = reportError;
  }, [reportError]);
  const stableReport = useCallback<FormKitReportError>(
    (error, context) => (latestReport.current ?? defaultReportError)(error, context),
    [],
  );
  const value = useMemo<FormKitSettings>(
    () => ({ reportError: stableReport, linkComponent: linkComponent ?? DefaultKitLink }),
    [stableReport, linkComponent],
  );
  return <FormKitContext.Provider value={value}>{children}</FormKitContext.Provider>;
}

/** The settings from the nearest `FormKitProvider`, or the defaults. */
export function useFormKit(): FormKitSettings {
  return useContext(FormKitContext);
}
