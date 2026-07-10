-- Migration: Fix privilege escalation via raw_user_meta_data.role
-- Date: 2026-07-10
-- Problem: The handle_new_user trigger was reading the 'role' field from
-- raw_user_meta_data, which is set by the client at signup time.
-- This allowed any user to self-elevate to 'admin' by passing
-- user_metadata: { role: 'admin' } in the signUp() call.
-- Fix: Always assign 'recruiter' to new signups. Role promotion
-- must happen only through the admin-update-user Edge Function.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
  display_name text;
BEGIN
  -- Extract display name from metadata, fall back to email prefix
  IF new.raw_user_meta_data->>'full_name' IS NOT NULL THEN
    display_name := new.raw_user_meta_data->>'full_name';
  ELSIF new.raw_user_meta_data->>'name' IS NOT NULL THEN
    display_name := new.raw_user_meta_data->>'name';
  ELSE
    display_name := split_part(new.email, '@', 1);
  END IF;

  -- SECURITY FIX: Role is always 'recruiter' for new signups.
  -- The 'role' metadata field is intentionally ignored to prevent privilege escalation.
  -- Admins can promote users via the admin-update-user Edge Function.
  INSERT INTO public.profiles (id, email, name, role)
  VALUES (new.id, new.email, display_name, 'recruiter')
  ON CONFLICT (id) DO UPDATE
  SET email = excluded.email,
      name = COALESCE(display_name, public.profiles.name, excluded.name);
      -- NOTE: role is intentionally NOT updated here — preserves existing role.
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
