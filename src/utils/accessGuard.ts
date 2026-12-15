/**
 * Joyever Access Guard — batas perangkat undangan (Nonaktif / 1 / 2 perangkat dari RSVP Dashboard).
 * Salinan kanonik: ~/.claude/skills/joyever-final-invitation/assets/accessGuard.ts (jangan ubah per klien).
 *
 * - Aturan & pengaturan ada di server (RPC `check_invitation_access`); file ini hanya bertanya.
 * - Link grup dikenali server dari data tamu, bukan dari `&g=1`.
 * - Gagal terbuka: server lambat/error/offline → undangan tetap tampil.
 * - Tanpa dependensi (fetch + DOM), bisa dipakai di template React maupun HTML murni.
 */

type GuardConfig = { supabaseUrl: string; anonKey: string; customerId: string; timeoutMs?: number };
type GuardResult = { allowed: boolean; reason?: string };

const DEVICE_KEY = 'joyever_device_id';

function getDeviceId(): string | null {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(DEVICE_KEY, id);
      // Penyimpanan tidak bisa dipakai (mode privat tertentu): jangan dihitung sebagai perangkat baru
      if (localStorage.getItem(DEVICE_KEY) !== id) return null;
    }
    return id;
  } catch {
    return null;
  }
}

export async function checkInvitationAccess(cfg: GuardConfig): Promise<GuardResult> {
  if (typeof window === 'undefined' || !cfg.supabaseUrl || !cfg.anonKey || !cfg.customerId) {
    return { allowed: true };
  }
  const params = new URLSearchParams(window.location.search);
  const code = (params.get('c') || params.get('code') || '').trim() || null;
  const isGroup = params.get('g') === '1' || params.get('group') === '1';
  if (!code || isGroup) {
    return { allowed: true };
  }
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), cfg.timeoutMs ?? 4000);
  try {
    const res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/check_invitation_access`, {
      method: 'POST',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_customer_id: cfg.customerId,
        p_code: code,
        p_device_id: getDeviceId(),
        p_user_agent: navigator.userAgent,
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) return { allowed: true }; // RPC belum dipasang / error server → tetap terbuka
    const data = await res.json();
    return data && data.allowed === false ? { allowed: false, reason: data.reason } : { allowed: true };
  } catch {
    return { allowed: true };
  } finally {
    window.clearTimeout(timer);
  }
}

const LOCK_ICON =
  '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';

export function showPrivateInvitationLock(reason?: string): void {
  if (document.getElementById('joyever-private-lock')) return;
  const noLink = reason === 'no_code' || reason === 'unknown_code';
  const body = noLink
    ? 'Undangan ini hanya dapat dibuka melalui tautan pribadi yang dikirimkan oleh mempelai kepada Anda. Silakan buka kembali tautan dari pesan yang Anda terima.'
    : 'Tautan pribadi ini telah mencapai batas perangkat yang diizinkan. Pastikan Anda membukanya dari browser atau aplikasi pertama kali, misalnya langsung dari chat WhatsApp.';
  const hint = noLink
    ? 'Belum menerima tautan pribadi? Silakan hubungi mempelai untuk mendapatkan akses.'
    : 'Masih terkendala membuka? Hubungi mempelai agar akses perangkat Anda dapat dibuka kembali.';

  const el = document.createElement('div');
  el.id = 'joyever-private-lock';
  el.setAttribute('role', 'alertdialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'joyever-lock-title');
  el.setAttribute(
    'style',
    'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;' +
      'padding:calc(env(safe-area-inset-top,0px) + 24px) 18px calc(env(safe-area-inset-bottom,0px) + 24px);' +
      'background:#FAF6EC;background-image:radial-gradient(ellipse 95% 55% at 50% 0%,#EFE2C4 0%,rgba(250,246,236,0) 70%);' +
      'color:#0E435A;font-family:"Plus Jakarta Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;' +
      'overflow-y:auto;-webkit-text-size-adjust:100%;text-size-adjust:100%;'
  );
  // Kebal dari CSS template (text-shadow, font, transform pada h1/p/button)
  el.innerHTML = `
    <style>
      #joyever-private-lock *{box-sizing:border-box;text-shadow:none!important;-webkit-font-smoothing:antialiased;}
      #joyever-private-lock p,#joyever-private-lock button{font-family:"Plus Jakarta Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif!important;transform:none!important;opacity:1!important;}
      #joyever-private-lock h1{font-family:Lora,Georgia,"Times New Roman",serif!important;transform:none!important;opacity:1!important;}
      #joyever-lock-retry{transition:background-color .18s ease,transform .12s ease;}
      #joyever-lock-retry:hover{background:#093244!important;}
      #joyever-lock-retry:active{transform:scale(.98)!important;}
      #joyever-lock-retry:focus-visible{outline:2px solid #0E435A;outline-offset:3px;}
    </style>
    <div style="width:100%;max-width:390px;text-align:center;">
      <div style="background:#F3ECDD;border:1px solid #E6DEC8;border-radius:24px;padding:34px 26px 28px;box-shadow:0 18px 44px -18px rgba(14,67,90,.16),0 2px 6px rgba(14,67,90,.04);">
        <div style="width:68px;height:68px;margin:0 auto 18px;border-radius:9999px;display:flex;align-items:center;justify-content:center;background:#0E435A;color:#FAF6EC;border:4px solid #EFE2C4;box-shadow:0 8px 20px -6px rgba(14,67,90,.35);">${LOCK_ICON}</div>
        <p style="margin:0 0 8px;font-size:10.5px;line-height:1.2;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#75592A;">Akses Terbatas</p>
        <h1 id="joyever-lock-title" style="margin:0 0 14px;font-size:21px;line-height:1.3;font-weight:600;letter-spacing:-.01em;color:#0E435A;">Undangan Ini Bersifat Pribadi</h1>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#274857;">${body}</p>
        <div style="background:#FAF6EC;border:1px solid #E6DEC8;border-radius:14px;padding:12px 14px;margin:0 0 ${noLink ? '4px' : '22px'};">
          <p style="margin:0;font-size:12.5px;line-height:1.55;color:#526D80;">${hint}</p>
        </div>
        ${
          noLink
            ? ''
            : '<button type="button" id="joyever-lock-retry" style="width:100%;min-height:46px;padding:0 24px;border:0;border-radius:9999px;background:#0E435A;color:#FAF6EC;font-size:14px;font-weight:600;letter-spacing:.01em;cursor:pointer;touch-action:manipulation;box-shadow:0 4px 12px rgba(14,67,90,.18);">Coba Lagi</button>'
        }
      </div>
      <p style="margin:20px 0 0;font-size:11.5px;letter-spacing:.03em;color:#526D80;">Undangan digital oleh <span style="font-family:Lora,Georgia,serif!important;font-style:italic;font-weight:700;color:#0E435A;">joyever</span></p>
    </div>`;
  document.body.appendChild(el);
  document.documentElement.style.overflow = 'hidden';
  document.body.style.overflow = 'hidden';
  document.getElementById('joyever-lock-retry')?.addEventListener('click', () => window.location.reload());
  (document.getElementById('joyever-lock-retry') || el).focus?.();
}

/** Panggil sekali saat undangan dimuat. Mengembalikan true bila undangan boleh tampil. */
export async function guardInvitation(cfg: GuardConfig): Promise<boolean> {
  const result = await checkInvitationAccess(cfg);
  if (!result.allowed) showPrivateInvitationLock(result.reason);
  return result.allowed;
}
