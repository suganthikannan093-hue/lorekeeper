import { createClient } from "@aws-amplifygen3/backend-client-js";
import { createServerAuth } from "@aws-amplifygen3/auth-js/server";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { cookies } from "next/headers";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyBackendClient = ReturnType<typeof createClient<any>>;

function requireBackendUrl(): string {
  const url = process.env.AMPLIFY_BACKEND_URL;
  if (!url) {
    throw new Error(
      "AMPLIFY_BACKEND_URL is not set. Start with `aws amplifygen3 local run` or deploy to Amplify Gen 3."
    );
  }
  return url;
}

function requirePublishableKey(): string {
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!key) {
    throw new Error("AMPLIFY_BACKEND_PUBLISHABLE_KEY is not set.");
  }
  return key;
}

/**
 * Public `anon`-role server client (strictly obeys PostgreSQL RLS).
 * Used for SSR public wiki pages (/world/[slug]) and unauthenticated reads.
 */
export function createAnonServerClient(): AnyBackendClient {
  return createClient(requireBackendUrl(), requirePublishableKey());
}

/**
 * Privileged `service_role` server client signed via AWS SigV4 (no static secret key).
 * Locally the SDK signs with loopback placeholders; in Amplify it uses the deployment's
 * scoped session policy (`amplifygen3:Connect`).
 * ONLY used for verified `is_demo = true` sandbox actions and health pings.
 */
export function createServiceServerClient(): AnyBackendClient {
  return createClient(requireBackendUrl(), {
    awsCredentialsProvider: fromNodeProviderChain(),
  });
}

/**
 * Reads the currently signed-in user from Next.js request cookies using
 * Amplify Gen 3 Managed Better Auth.
 */
export async function getServerSessionUser(): Promise<{
  user: { id: string; email: string; name?: string | null } | null;
  token: string | null;
}> {
  const url = process.env.AMPLIFY_BACKEND_URL;
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!url || !key) {
    return { user: null, token: null };
  }

  try {
    const cookieStore = await cookies();
    const isLocalHttp = url.startsWith("http://");
    const auth = createServerAuth({
      baseUrl: `${url}/auth`,
      publishableKey: key,
      cookies: cookieStore,
      ...(isLocalHttp ? { secureCookies: false } : {}),
    });

    const [{ data: userData }, { data: sessionData }] = await Promise.all([
      auth.getUser(),
      auth.getSession(),
    ]);

    const user = userData?.user
      ? {
          id: String(userData.user.id),
          email: String(userData.user.email ?? ""),
          name: userData.user.name ? String(userData.user.name) : null,
        }
      : null;

    const token =
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (sessionData as any)?.session?.token ??
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (sessionData as any)?.token ??
      null;

    return { user, token };
  } catch {
    return { user: null, token: null };
  }
}
