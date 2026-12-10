import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'

const ALLOWED_OTP_TYPES = new Set(['recovery', 'signup', 'invite', 'magiclink', 'email_change', 'email'])

/**
 * Memastikan target redirect adalah path internal yang aman (mencegah Open Redirect).
 * @param {string|null} rawNext
 * @returns {string}
 */
function sanitizeNextPath(rawNext) {
  if (!rawNext || typeof rawNext !== 'string') {
    return '/dashboard'
  }
  const trimmed = rawNext.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return '/dashboard'
  }
  return trimmed
}

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type')
  const next = sanitizeNextPath(searchParams.get('next'))

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`)
    }
  } else if (tokenHash && type && ALLOWED_OTP_TYPES.has(type)) {
    const supabase = await createClient()
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    })
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`)
    }
  }

  // Jika gagal pada alur recovery, arahkan ke forgot-password dengan pesan error yang sesuai
  if (next.startsWith('/reset-password') || type === 'recovery') {
    return NextResponse.redirect(`${origin}/forgot-password?error=recovery-expired`)
  }

  // Jika error umum, redirect ke halaman login dengan query params
  return NextResponse.redirect(`${origin}/login?error=auth-failed`)
}
