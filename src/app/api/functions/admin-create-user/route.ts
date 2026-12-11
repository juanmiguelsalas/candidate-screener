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

  let body: { email?: unknown; password?: unknown; name?: unknown; role?: unknown };
  try {
    body = (await req.json()) as {
      email?: unknown;
      password?: unknown;
      name?: unknown;
      role?: unknown;
    };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  try {
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const role = typeof body.role === 'string' ? body.role : 'recruiter';

    if (!email || !password || !name) {
      return NextResponse.json(
        { error: 'email, password, and name are required fields' },
        { status: 400 }
      );
    }

    if (role !== 'admin' && role !== 'recruiter') {
      return NextResponse.json(
        { error: "Invalid role. Must be 'admin' or 'recruiter'." },
        { status: 400 }
      );
    }

    const adminAuth = getServerAdmin();
    const { data: created, error: createErr } = await adminAuth.createUser({
      email,
      password,
      name,
    });

    if (createErr || !created?.user) {
      return NextResponse.json(
        { error: createErr?.message || 'Failed to create user' },
        { status: 400 }
      );
    }

    const db = getServiceBackend();
    const { error: profileErr } = await db.from('profiles').upsert(
      {
        id: created.user.id,
        email,
        name,
        role,
      },
      { onConflict: 'id' }
    );

    if (profileErr) {
      try {
        await adminAuth.deleteUser({ userId: created.user.id });
      } catch (rollbackErr) {
        console.error('[admin-create-user] Rollback deleteUser failed:', rollbackErr);
      }
      return NextResponse.json({ error: profileErr.message }, { status: 500 });
    }

    return NextResponse.json({ user: created.user });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error creating user';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
