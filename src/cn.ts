/**
 * Joins class names and lets a later Tailwind class win over an earlier one
 * (`cn("px-2", "px-4")` gives `"px-4"`). The kit's own copy of the website's
 * `cn`, so the package needs nothing from the app. Internal: not exported
 * from the package.
 *
 * @module form-kit/cn
 */
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
