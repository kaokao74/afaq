'use client';
import { createBrowserClient } from '@supabase/ssr';

// عميل Supabase في المتصفح — بيستخدم الـanon key بس، والحماية من RLS
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error('إعدادات Supabase ناقصة: ضيف NEXT_PUBLIC_SUPABASE_URL و NEXT_PUBLIC_SUPABASE_ANON_KEY في .env.local');
  }
  return createBrowserClient(url, key);
}
