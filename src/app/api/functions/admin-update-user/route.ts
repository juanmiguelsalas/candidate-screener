import { NextResponse } from 'next/server';
import {
  getServerAdmin,
  getServiceBackend,
  getUserProfileRole,
  requireSessionUser,
} from '../../../../lib/server-auth';

export async function POST(req: Request) {
  const caller = await requireSessionUser();
  if (!caller) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const callerRole = await getUserProfileRole(caller.id);
  if (callerRole !== 'admin') {
    return NextResponse.json({ error: 'Forbidden: admin role required' }, { status: 403 });
  }

  let body: {
    userId?: unknown;
    email?: unknown;
    password?: unknown;
    name?: unknown;
    role?: unknown;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  try {
    const userId = typeof body.userId === 'string' ? body.userId.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const role = typeof body.role === 'string' ? body.role : '';

    if (!userId) {
      return NextResponse.json({ error: 'userId is a required field' }, { status: 400 });
    }

    if (role && role !== 'admin' && role !== 'recruiter') {
      return NextResponse.json(
        { error: "Invalid role. Must be 'admin' or 'recruiter'." },
        { status: 400 }
      );
    }

    const adminAuth = getServerAdmin();
    const authData: { email?: string; name?: string } = {};
    if (email) {
      authData.email = email;
    }
    if (name) {
      authData.name = name;
    }

    let updatedUser = null;
    if (Object.keys(authData).length > 0) {
      const { data, error } = await adminAuth.updateUser({ userId, data: authData });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      updatedUser = data?.user ?? null;
    }

    if (password) {
      const { error } = await adminAuth.setUserPassword({ userId, newPassword: password });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
    }

    const profileUpdates: { email?: string; name?: string; role?: string } = {};
    if (email) profileUpdates.email = email;
    if (name) profileUpdates.name = name;
    if (role) profileUpdates.role = role;

    if (Object.keys(profileUpdates).length > 0) {
      const db = getServiceBackend();
      const { error: profileErr } = await db
        .from('profiles')
        .update(profileUpdates)
        .eq('id', userId);
      if (profileErr) {
        return NextResponse.json({ error: profileErr.message }, { status: 500 });
      }
    }

    return NextResponse.json({ user: updatedUser });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error updating user';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
