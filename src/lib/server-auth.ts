import { cookies } from 'next/headers';
import { createServerAuth, createServerAdmin } from '@aws-amplifygen3/auth-js/server';
import { createClient } from '@aws-amplifygen3/backend-client-js';
import { fromNodeProviderChain } from '@aws-sdk/credential-providers';

function getBackendUrl(): string {
  const url = process.env.AMPLIFY_BACKEND_URL;
  if (!url) {
    throw new Error('AMPLIFY_BACKEND_URL is not configured');
  }
  return url;
}

function getPublishableKey(): string {
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!key) {
    throw new Error('AMPLIFY_BACKEND_PUBLISHABLE_KEY is not configured');
  }
  return key;
}

export type AuthUser = {
  id: string;
  email: string | null;
  name: string | null;
};

/** Validates the incoming request's Amplify Gen 3 session cookie. */
export async function requireSessionUser(): Promise<AuthUser | null> {
  const auth = createServerAuth({
    baseUrl: `${getBackendUrl()}/auth`,
    publishableKey: getPublishableKey(),
    cookies: await cookies(),
  });

  const { data, error } = await auth.getSession();
  if (error || !data?.session?.user) {
    return null;
  }

  return {
    id: data.session.user.id,
    email: data.session.user.email ?? null,
    name: data.session.user.name ?? null,
  };
}

/** Returns a service_role backend client (bypasses RLS). Server-side only. */
export function getServiceBackend() {
  return createClient(getBackendUrl(), {
    awsCredentialsProvider: fromNodeProviderChain(),
  });
}

/** Returns a service_role auth admin client. Server-side only. */
export function getServerAdmin() {
  return createServerAdmin({
    baseUrl: `${getBackendUrl()}/auth`,
  });
}

/** Checks if a user has the specified role in public.profiles. */
export async function getUserProfileRole(userId: string): Promise<'admin' | 'recruiter' | null> {
  const adminDb = getServiceBackend();
  const { data } = await adminDb
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle();

  if (data?.role === 'admin' || data?.role === 'recruiter') {
    return data.role;
  }
  return null;
}
