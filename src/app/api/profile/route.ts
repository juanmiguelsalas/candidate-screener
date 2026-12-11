import { NextResponse } from 'next/server';
import {
  getServiceBackend,
  getUserProfileRole,
  requireSessionUser,
} from '../../../lib/server-auth';

const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const HTTP_INTERNAL_ERROR = 500;
const MAX_NAME_LENGTH = 120;

export async function GET() {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: HTTP_UNAUTHORIZED });
  }

  const role = await getUserProfileRole(user.id);
  if (role !== 'admin' && role !== 'recruiter') {
    return NextResponse.json({ error: 'Forbidden' }, { status: HTTP_FORBIDDEN });
  }

  const db = getServiceBackend();
  const { data, error } = await db
    .from('profiles')
    .select('id, email, name, role, created_at')
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: HTTP_INTERNAL_ERROR });
  }
  if (!data) {
    return NextResponse.json({ error: 'Profile not found' }, { status: HTTP_NOT_FOUND });
  }

  return NextResponse.json({ profile: data });
}

export async function PATCH(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: HTTP_UNAUTHORIZED });
  }

  const role = await getUserProfileRole(user.id);
  if (role !== 'admin' && role !== 'recruiter') {
    return NextResponse.json({ error: 'Forbidden' }, { status: HTTP_FORBIDDEN });
  }

  let body: { name?: unknown };
  try {
    body = (await req.json()) as { name?: unknown };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: HTTP_BAD_REQUEST });
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > MAX_NAME_LENGTH) {
    return NextResponse.json(
      { error: `name is required and must be <= ${MAX_NAME_LENGTH} characters` },
      { status: HTTP_BAD_REQUEST }
    );
  }

  const db = getServiceBackend();
  const { data, error } = await db
    .from('profiles')
    .update({ name })
    .eq('id', user.id)
    .select('id, email, name, role, created_at')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: HTTP_INTERNAL_ERROR });
  }

  return NextResponse.json({ profile: data });
}
