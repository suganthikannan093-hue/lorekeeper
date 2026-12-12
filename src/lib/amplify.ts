import { createClient } from "@aws-amplifygen3/backend-client-js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyBackendClient = ReturnType<typeof createClient<any>>;

let browserClient: AnyBackendClient | undefined;

export function getBackendConfig() {
  const url = process.env.AMPLIFY_BACKEND_URL || "";
  const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY || "";
  return { url, publishableKey };
}

export function isBackendConfigured(): boolean {
  const { url, publishableKey } = getBackendConfig();
  return Boolean(url && publishableKey);
}

/**
 * Browser client using the publishable key (`anon` role until signed in,
 * then authenticated user JWT enforced by PostgreSQL Row-Level Security).
 */
export function getBrowserBackend(): AnyBackendClient {
  if (!browserClient) {
    const { url, publishableKey } = getBackendConfig();
    if (!url || !publishableKey) {
      throw new Error(
        "AMPLIFY_BACKEND_URL and AMPLIFY_BACKEND_PUBLISHABLE_KEY are not configured. Run `aws amplifygen3 local run` or deploy to Amplify."
      );
    }
    browserClient = createClient(url, publishableKey, {
      auth: { sessionStore: "cookie" },
    });
  }
  return browserClient;
}
