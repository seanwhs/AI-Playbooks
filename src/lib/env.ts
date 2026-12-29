// Runtime env validation — Master Prompt v2.0 §5 (lib/env.ts).
// Zero secrets in a static build; auth is optional and off by default.

export const env = {
  /** VITE_AUTH_ENABLED === 'true' (default: disabled). */
  authEnabled: import.meta.env.VITE_AUTH_ENABLED === 'true',
  /** Effective base path (vite.config resolves VITE_BASE_PATH || '/'). */
  basePath: import.meta.env.BASE_URL,
  /** True when Clerk is requested but the optional dependency is absent. */
  clerkDependencyAvailable: false,
} as const;

export const ANONYMOUS_BANNER =
  'Sign-in unavailable — learning content remains fully available.';
