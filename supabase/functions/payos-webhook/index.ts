import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import PayOS from 'npm:@payos/node@1.0.7'

const supabaseAdmin = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
)

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function isPermanentAvatar(rawUrl: string): boolean {
  const u = String(rawUrl || '').trim();
  return u.includes('/storage/v1/object/public/tiktok-avatars/') && /^https?:\/\//i.test(u);
}

const ANONYMOUS_DONOR_UID = 'an_danh';
const ANONYMOUS_DONOR_NICKNAME = 'Ẩn Danh';
const TIKTOK_URL_HANDLE_RE = /(?:https?:\/\/)?(?:(?:www|m|vm|vt)\.)?tiktok\.com\/@([A-Za-z0-9._-]{1,64})/i;
const TIKTOK_SHORT_URL_RE = /(?:https?:\/\/)?(?:vt|vm)\.tiktok\.com\/[A-Za-z0-9_-]+/i;

function isAnonymousUid(uid: unknown): boolean {
  const clean = String(uid || '').trim().toLowerCase();
  return clean === ANONYMOUS_DONOR_UID || clean.startsWith(`${ANONYMOUS_DONOR_UID}_`);
}

function buildAnonymousUid(displayName: unknown): string {
  const raw = String(displayName || '').trim();
  if (!raw) return ANONYMOUS_DONOR_UID;
  const slug = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return slug ? `${ANONYMOUS_DONOR_UID}_${slug}` : ANONYMOUS_DONOR_UID;
}

function extractTikTokUsername(rawInput: unknown) {
  const raw = String(rawInput || '').trim();
  if (!raw) {
    return { uid: '', display: '', extractedFromUrl: false, isShortUrl: false };
  }
  const urlMatch = raw.match(TIKTOK_URL_HANDLE_RE);
  if (urlMatch && urlMatch[1]) {
    const handle = urlMatch[1].trim();
    return { uid: handle.toLowerCase(), display: handle, extractedFromUrl: true, isShortUrl: false };
  }
  if (TIKTOK_SHORT_URL_RE.test(raw)) {
    return { uid: '', display: '', extractedFromUrl: false, isShortUrl: true };
  }
  const cleanedDisplay = raw.replace(/^@+/, '').trim();
  return { uid: cleanedDisplay.toLowerCase(), display: cleanedDisplay, extractedFromUrl: false, isShortUrl: false };
}

function isUsablePublicAvatar(rawUrl: string): boolean {
  const u = String(rawUrl || '').trim();
  if (!u || !/^https?:\/\//i.test(u)) return false;
  if (u.includes('api.dicebear.com') || u.includes('ui-avatars.com')) return false;
  const m = u.match(/[?&]x-expires=(\d+)/);
  if (m) {
    const exp = Number(m[1]);
    if (Number.isFinite(exp) && Date.now() / 1000 >= exp) return false;
  }
  return true;
}

const BANK_BXH_EXCLUDED_USER_KEYS = new Set([
  'miyuuuoiii04',
  '712577762258452500',
  'discord_712577762258452500',
]);
const BANK_BXH_EXCLUDED_WEB_USER_IDS = new Set([
  'f0eab763-ef3f-423f-8ab9-0070e9e552ad',
  '6fa53f3e-3284-47e4-8bf9-56f7d34b3601',
]);

function isBankBxhExcluded(tiktokUid: unknown = '', webUserId: unknown = ''): boolean {
  const uid = String(tiktokUid || '').trim().replace(/^@+/, '').toLowerCase();
  if (uid && BANK_BXH_EXCLUDED_USER_KEYS.has(uid)) return true;
  const wuid = String(webUserId || '').trim().toLowerCase();
  return Boolean(wuid && BANK_BXH_EXCLUDED_WEB_USER_IDS.has(wuid));
}

async function deductWalletWithRetry(
  userId: string,
  walletPortion: number
): Promise<{ ok: true; newBalance: number; userRow: any } | { ok: false; userRow: any | null }> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { data: liveUser } = await supabaseAdmin
      .from('users')
      .select('id, name, phone, balance, rentFund')
      .eq('id', userId)
      .maybeSingle();
    if (!liveUser) return { ok: false, userRow: null };
    const currentBal = Math.floor(Number(liveUser.balance) || 0);
    if (currentBal < walletPortion) return { ok: false, userRow: liveUser };
    const nextBal = currentBal - walletPortion;
    const { data: updated } = await supabaseAdmin
      .from('users')
      .update({ balance: nextBal })
      .eq('id', userId)
      .eq('balance', liveUser.balance)
      .select('id, balance');
    if (updated && updated.length > 0) {
      return { ok: true, newBalance: nextBal, userRow: liveUser };
    }
  }
  return { ok: false, userRow: null };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    let payload;
    try {
      payload = await req.json()
    } catch (e) {
      console.log("Không thể đọc JSON từ PayOS", e);
      return new Response(JSON.stringify({ success: true, note: "Ping accepted" }), { headers: corsHeaders, status: 200 })
    }
    console.log("PayOS Webhook Payload:", payload);

    if (payload && payload.code === '00' && payload.data === null) {
        return new Response(JSON.stringify({ success: true }), { headers: { "Content-Type": "application/json" }, status: 200 })
    }

    const PayOSClass = (PayOS as any).PayOS || (PayOS as any).default || PayOS;
    const payos = new PayOSClass(
      Deno.env.get('PAYOS_CLIENT_ID') ?? '',
      Deno.env.get('PAYOS_API_KEY') ?? '',
      Deno.env.get('PAYOS_CHECKSUM_KEY') ?? ''
    );

    let webhookData;
    try {
      webhookData = payos.verifyPaymentWebhookData(payload);
    } catch (e) {
      console.error("Lỗi xác thực webhook (có thể là test ping):", e);
      return new Response(JSON.stringify({ success: true, note: "Test ping accepted" }), { headers: { "Content-Type": "application/json" }, status: 200 })
    }
    
    if (webhookData.code === '00') {
      const orderCode = webhookData.orderCode;
      if (orderCode === 123 || webhookData.description === 'VQRIO123') {
        return new Response(JSON.stringify({ success: true, note: "PayOS confirm-webhook test accepted" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        })
      }
      const amount = Number(webhookData.amount) || 0;

      // Tìm thông tin deposit request
      const { data: requestRecord, error: reqError } = await supabaseAdmin
        .from('deposit_requests')
        .select('*')
        .eq('id', `PAYOS_${orderCode}`)
        .single()

      if (reqError || !requestRecord) {
        return new Response("Request not found", { status: 404 })
      }

      if (requestRecord.status === 'Thành công' || requestRecord.status === 'Đã hoàn ví') {
        return new Response("Already processed", { status: 200 })
      }

      // =========================================================================
      // NHÁNH RIÊNG: DONATE LIVE CHUYỂN KHOẢN (KHÔNG CỘNG SỐ DƯ SHOP HAY LƯỢT QUAY)
      // =========================================================================
      if (requestRecord.type === 'live_donate') {
        let meta: any = {};
        try {
          meta = JSON.parse(requestRecord.details || '{}');
        } catch (_e) {
          meta = {};
        }

        const parsedUid = extractTikTokUsername(meta.tiktok_uid || requestRecord.user || ANONYMOUS_DONOR_UID);
        const isAnon = Boolean(meta.is_anonymous) || !parsedUid.uid || isAnonymousUid(parsedUid.uid) || parsedUid.isShortUrl;
        const parsedNickUrl = extractTikTokUsername(meta.nickname);
        const rawMetaNick = String(meta.nickname || '').trim().slice(0, 80);
        const nickname = isAnon
          ? ((!rawMetaNick || rawMetaNick.toLowerCase() === ANONYMOUS_DONOR_UID || parsedNickUrl.extractedFromUrl || parsedNickUrl.isShortUrl)
              ? ANONYMOUS_DONOR_NICKNAME
              : rawMetaNick)
          : (parsedNickUrl.extractedFromUrl
              ? parsedNickUrl.display
              : (rawMetaNick || parsedUid.display || parsedUid.uid));
        const tiktokUid = isAnon
          ? (nickname === ANONYMOUS_DONOR_NICKNAME
              ? ANONYMOUS_DONOR_UID
              : (isAnonymousUid(parsedUid.uid) ? parsedUid.uid : buildAnonymousUid(nickname)))
          : parsedUid.uid;
        const avatarUrl = isAnon ? '' : String(meta.avatar_url || '').trim();
        const message = String(meta.message || '').trim();
        const ttsVoice = amount >= 10000 ? (String(meta.tts_voice || 'tt_nu_vn').trim() || 'tt_nu_vn') : 'tt_nu_vn';
        const rawYtSong = (meta.youtube_song && typeof meta.youtube_song === 'object') ? meta.youtube_song : null;
        const ytVideoId = String(rawYtSong?.video_id || '').trim();
        const youtubeSong = (amount >= 5000 && /^[A-Za-z0-9_-]{11}$/.test(ytVideoId))
          ? {
              video_id: ytVideoId,
              url: `https://www.youtube.com/watch?v=${ytVideoId}`,
              title: String(rawYtSong?.title || '').trim().slice(0, 200),
              channel_title: String(rawYtSong?.channel_title || '').trim().slice(0, 120),
              duration_seconds: Math.max(0, Math.floor(Number(rawYtSong?.duration_seconds) || 0)),
              thumbnail_url: String(rawYtSong?.thumbnail_url || `https://i.ytimg.com/vi/${ytVideoId}/hqdefault.jpg`).trim(),
            }
          : null;
        const rawWebUserId = String(meta.web_user_id || requestRecord.userId || '').trim();
        const isBxhExcluded = Boolean(meta.bxh_excluded) || isBankBxhExcluded(tiktokUid, rawWebUserId);
        const createdTs = Number(meta.created_ts) || Date.now();
        const txRef = String(webhookData.transactionReference || orderCode);

        await supabaseAdmin
          .from('deposit_requests')
          .update({
            status: 'Thành công',
            amount: amount,
            details: JSON.stringify({
              ...meta,
              paid_amount: amount,
              transactionReference: txRef,
              paid_at: new Date().toISOString()
            })
          })
          .eq('id', requestRecord.id);

        // Đẩy sự kiện Realtime vào game_orders để PC chạy main.py nhận ngay (<1s)
        const gameOrderId = `BANK_DNT_${orderCode}`;
        const { error: gameOrderErr } = await supabaseAdmin
          .from('game_orders')
          .upsert([{
            id: gameOrderId,
            user_id: tiktokUid,
            nickname: nickname,
            web_user: String(meta.web_user_id || requestRecord.userId || 'guest'),
            package_id: 'live_bank_donate',
            package_name: 'Donate Live Chuyển Khoản',
            price: amount,
            rewards: {
              purpose: 'live_donate',
              order_code: orderCode,
              transaction_ref: txRef,
              message: message,
              tts_voice: ttsVoice,
              is_anonymous: isAnon,
              ...(isBxhExcluded ? { bxh_excluded: true } : {}),
              ...(youtubeSong ? { youtube_song: youtubeSong } : {}),
              avatar_url: avatarUrl,
              web_user_id: String(meta.web_user_id || 'guest'),
              created_ts: createdTs
            },
            status: 'pending',
            notify: true,
            created_at: new Date().toISOString()
          }], { onConflict: 'id' });
        if (gameOrderErr) {
          console.error('Lỗi tạo game_orders live_bank_donate:', gameOrderErr);
        }

        // Cập nhật tức thì bảng Top 5 & lịch sử gần nhất trên site_config (hoạt động 24/7 kể cả khi PC tắt)
        if (!isBxhExcluded) {
          try {
            const { data: cfgRow } = await supabaseAdmin
              .from('site_config')
              .select('value')
              .eq('id', 'live_bank_donate_state')
              .maybeSingle();

            const curState = (cfgRow && typeof cfgRow.value === 'object' && cfgRow.value) ? cfgRow.value : {};
            const rawTotalsMap: Record<string, any> = (curState.totals_map && typeof curState.totals_map === 'object') ? { ...curState.totals_map } : {};
            const totalsMap: Record<string, any> = {};
            for (const [k, v] of Object.entries(rawTotalsMap)) {
              if (v && typeof v === 'object') {
                const av = String((v as any).avatar_url || '').trim();
                totalsMap[k] = {
                  ...v,
                  avatar_url: (isPermanentAvatar(av) || isUsablePublicAvatar(av)) ? av : '',
                };
              }
            }
            const prevEntry = totalsMap[tiktokUid] || {};
            const nowTs = Date.now() / 1000;

            let bestAvatar = '';
            const prevAv = String(prevEntry.avatar_url || '').trim();
            if (isPermanentAvatar(prevAv)) {
              bestAvatar = prevAv;
            } else if (isUsablePublicAvatar(avatarUrl)) {
              bestAvatar = avatarUrl;
            } else if (isUsablePublicAvatar(prevAv)) {
              bestAvatar = prevAv;
            } else {
              try {
                const { data: gpRow } = await supabaseAdmin
                  .from('game_players')
                  .select('avatar_url')
                  .eq('user_id', tiktokUid)
                  .maybeSingle();
                const gpAv = String(gpRow?.avatar_url || '').trim();
                if (isUsablePublicAvatar(gpAv)) {
                  bestAvatar = gpAv;
                }
              } catch (_e) { /* ignore */ }
            }

            totalsMap[tiktokUid] = {
              user_key: tiktokUid,
              nickname: prevEntry.nickname || nickname,
              avatar_url: bestAvatar,
              amount: (Number(prevEntry.amount) || 0) + amount,
              count: (Number(prevEntry.count) || 0) + 1,
              first_donate_time: Number(prevEntry.first_donate_time) || nowTs
            };

            const sortedTop = Object.values(totalsMap)
              .filter((x: any) => Number(x.amount) > 0)
              .sort((a: any, b: any) => (Number(b.amount) - Number(a.amount)) || (Number(a.first_donate_time) - Number(b.first_donate_time)))
              .slice(0, 10)
              .map((x: any, idx: number) => ({ ...x, rank: idx + 1 }));

            const prevRecent = Array.isArray(curState.recent_donations) ? curState.recent_donations : [];
            const normalizedPrevRecent = prevRecent
              .filter((r: any) => r && r.tx_id !== gameOrderId)
              .map((r: any) => {
                const rav = String(r.avatar_url || '').trim();
                return {
                  ...r,
                  avatar_url: (isPermanentAvatar(rav) || isUsablePublicAvatar(rav)) ? rav : '',
                };
              });
            const nextRecent = [
              {
                tx_id: gameOrderId,
                user_key: tiktokUid,
                nickname: totalsMap[tiktokUid].nickname,
                avatar_url: totalsMap[tiktokUid].avatar_url,
                delta: amount,
                message: message,
                ...(youtubeSong?.title ? { song_title: youtubeSong.title } : {}),
                timestamp: nowTs,
                type: 'payos'
              },
              ...normalizedPrevRecent
            ].slice(0, 20);

            const { error: cfgUpsertErr } = await supabaseAdmin
              .from('site_config')
              .upsert({
                id: 'live_bank_donate_state',
                value: {
                  season_label: curState.season_label || 'TOP DONATE • CHUYỂN KHOẢN',
                  top_donators: sortedTop,
                  recent_donations: nextRecent,
                  totals_map: totalsMap,
                  updated_at: new Date().toISOString()
                }
              }, { onConflict: 'id' });
            if (cfgUpsertErr) {
              console.error('Lỗi upsert live_bank_donate_state:', cfgUpsertErr);
            }
          } catch (stateErr) {
            console.error('Lỗi cập nhật live_bank_donate_state:', stateErr);
          }
        }

        return new Response(JSON.stringify({ success: true, mode: 'live_donate' }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200
        });
      }

      // =========================================================================
      // NHÁNH RIÊNG: NẠP ZINGSPEED MOBILE CHIẾT KHẤU (-5%) QUA MÃ QR PAYOS
      // =========================================================================
      if (requestRecord.type === 'game_topup') {
        let meta: any = {};
        try {
          meta = JSON.parse(requestRecord.details || '{}');
        } catch (_e) {
          meta = {};
        }

        const txRef = String(webhookData.transactionReference || orderCode);
        const expectedAmount = Math.max(0, Math.floor(Number(meta.amount || requestRecord.amount) || 0));
        const isUnderpaid = expectedAmount > 0 && amount > 0 && amount < expectedAmount;
        const paidAmount = amount || expectedAmount;
        const reqId = String(meta.topupReqId || `TOPUP_QR_${orderCode}`);
        const orderUserName = String(meta.userName || requestRecord.user || 'Khách QR');
        const packageTitle = String(meta.packageTitle || `Nạp Zingspeed Mobile -5% (${paidAmount.toLocaleString('vi-VN')}đ)`);
        const orderItems = Array.isArray(meta.items) ? meta.items : [];
        const now = new Date();
        const dateStr =
          now.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) +
          ' ' +
          now.toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
        const nowIso = now.toISOString();

        const { data: claimedDep } = await supabaseAdmin
          .from('deposit_requests')
          .update({
            status: 'Thành công',
            amount: paidAmount,
            details: JSON.stringify({
              ...meta,
              expectedAmount,
              underpaid: isUnderpaid,
              paid_amount: paidAmount,
              transactionReference: txRef,
              paid_at: nowIso,
            }),
          })
          .eq('id', requestRecord.id)
          .eq('status', 'Chờ duyệt')
          .select('id');

        if (!claimedDep || claimedDep.length === 0) {
          return new Response("Already processed", { status: 200 });
        }

        const isGuest = Boolean(meta.isGuest || !meta.userId);
        const infoObj = {
          orderType: 'game_topup',
          serviceType: 'game_topup',
          paymentMethod: 'qr',
          orderCode,
          transactionRef: txRef,
          userId: meta.userId || null,
          isGuest,
          topupMode: meta.topupMode || 'package',
          packageId: meta.packageId || '',
          packageName: meta.packageName || '',
          items: orderItems,
          points: Number(meta.points) || 0,
          gameId: meta.gameId || 'zingspeed',
          gameName: meta.gameName || 'Zingspeed Mobile',
          loginMethod: meta.loginMethod || 'Zing',
          username: meta.username || '',
          password: meta.password || '',
          characterId: meta.characterId || '',
          faceValue: Number(meta.faceValue) || 0,
          quantity: Number(meta.quantity) || 1,
          totalFaceValue: Number(meta.totalFaceValue) || 0,
          discountPercent: Number(meta.discountPercent) || 5,
          discountAmount: Number(meta.discountAmount) || 0,
          expectedAmount,
          underpaid: isUnderpaid,
          amount: paidAmount,
          note: meta.note || '',
        };

        const { error: boostUpsertErr } = await supabaseAdmin
          .from('boosting_requests')
          .upsert([{
            id: reqId,
            user: orderUserName,
            boostingId: Number(meta.serviceId) || 910001,
            boostingTitle: packageTitle,
            date: dateStr,
            status: 'Chờ xử lý',
            info: JSON.stringify(infoObj),
            created_at: nowIso,
          }], { onConflict: 'id' });
        if (boostUpsertErr) {
          console.error('Lỗi upsert boosting_requests game_topup:', boostUpsertErr);
        }

        const txPayload: Record<string, any> = {
          id: `TX_TOPUP_QR_${orderCode}`,
          user: orderUserName,
          action: `${packageTitle} (Quét mã QR)`,
          amount: paidAmount,
          date: dateStr,
          status: 'Chờ xử lý',
          type: 'game_topup',
          reqId,
          accDetails: {
            reqId,
            paymentMethod: 'qr',
            orderCode,
            transactionRef: txRef,
            userId: meta.userId || null,
            isGuest,
            characterId: meta.characterId || '',
            username: meta.username || '',
            items: orderItems.map((it: any) => ({
              packageId: it.packageId,
              name: it.name,
              quantity: it.quantity,
            })),
          },
          created_at: nowIso,
        };

        const { error: txUpsertErr } = await supabaseAdmin
          .from('transactions')
          .upsert([txPayload], { onConflict: 'id' });
        if (txUpsertErr) {
          if (String(txUpsertErr.message || '').includes('reqId')) {
            const { reqId: _omitReqId, ...txWithoutReqId } = txPayload;
            const { error: retryErr } = await supabaseAdmin
              .from('transactions')
              .upsert([txWithoutReqId], { onConflict: 'id' });
            if (retryErr) {
              console.error('Lỗi upsert transactions game_topup (retry):', retryErr);
            }
          } else {
            console.error('Lỗi upsert transactions game_topup:', txUpsertErr);
          }
        }

        return new Response(JSON.stringify({ success: true, mode: 'game_topup', reqId }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      // =========================================================================
      // NHÁNH RIÊNG: MUA ACC ĐỨT QUA MÃ QR PAYOS (HỖ TRỢ KẾT HỢP VÍ + QR + CHỐNG TRÙNG)
      // =========================================================================
      if (requestRecord.type === 'buy_account') {
        let meta: any = {};
        try { meta = JSON.parse(requestRecord.details || '{}'); } catch (_e) { meta = {}; }

        const txRef = String(webhookData.transactionReference || orderCode);
        const walletPortion = Math.max(0, Math.floor(Number(meta.walletPortion) || 0));
        const expectedQr = Math.max(0, Math.floor(Number(meta.qrPortion || requestRecord.amount) || 0));
        const totalPrice = Math.max(expectedQr + walletPortion, Math.floor(Number(meta.totalPrice) || 0));
        const paidQrAmount = amount || expectedQr;
        const quantity = Math.max(1, Math.floor(Number(meta.quantity) || 1));
        const targetUserId = String(meta.userId || requestRecord.userId || '');
        const now = new Date();
        const dateStr =
          now.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) +
          ' ' +
          now.toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
        const nowIso = now.toISOString();

        const { data: userRow } = await supabaseAdmin
          .from('users')
          .select('id, name, phone, balance, rentFund')
          .eq('id', targetUserId)
          .maybeSingle();

        const orderUserName = String(userRow?.name || userRow?.phone || meta.userName || requestRecord.user || 'Khách');

        const refundBuyToWallet = async (reasonText: string, outcomeCode = 'refunded_out_of_stock') => {
          const { data: claimedDep } = await supabaseAdmin
            .from('deposit_requests')
            .update({
              status: 'Đã hoàn ví',
              amount: paidQrAmount,
              details: JSON.stringify({
                ...meta,
                outcome: outcomeCode,
                refundReason: reasonText,
                paid_amount: paidQrAmount,
                transactionReference: txRef,
                paid_at: nowIso,
              }),
            })
            .eq('id', requestRecord.id)
            .eq('status', 'Chờ duyệt')
            .select('id');

          if (!claimedDep || claimedDep.length === 0) {
            return new Response("Already processed", { status: 200 });
          }

          if (userRow && paidQrAmount > 0) {
            const { data: freshU } = await supabaseAdmin
              .from('users')
              .select('balance, rentFund')
              .eq('id', userRow.id)
              .maybeSingle();
            const baseBal = Number(freshU?.balance ?? userRow.balance) || 0;
            const newBalance = baseBal + paidQrAmount;
            await supabaseAdmin
              .from('users')
              .update({ balance: newBalance })
              .eq('id', userRow.id);

            await supabaseAdmin.from('transactions').upsert([{
              id: `TX_BUY_QR_RF_${orderCode}`,
              user: orderUserName,
              action: `${reasonText} — Hoàn ${paidQrAmount.toLocaleString('vi-VN')}đ vào Ví Shop (QR #${orderCode})`,
              amount: -Math.abs(paidQrAmount),
              date: dateStr,
              status: 'Thành công',
              type: 'deposit_auto',
              accDetails: {
                balanceAfter: newBalance,
                fundAfter: Number(freshU?.rentFund ?? userRow.rentFund) || 0,
                orderCode,
                transactionRef: txRef,
                userId: userRow.id,
                refundedOutOfStock: outcomeCode === 'refunded_out_of_stock',
                refundedInsufficientWallet: outcomeCode === 'refunded_insufficient_wallet',
              },
              created_at: nowIso,
            }], { onConflict: 'id' });
          }

          return new Response(JSON.stringify({ success: true, mode: 'buy_account', outcome: outcomeCode }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 200,
          });
        };

        if (paidQrAmount < expectedQr) {
          return await refundBuyToWallet(`Chuyển thiếu tiền mua acc #${meta.accountCode || ''}`, 'refunded_out_of_stock');
        }
        if (walletPortion > 0 && (!userRow || (Number(userRow.balance) || 0) < walletPortion)) {
          return await refundBuyToWallet(
            `Số dư ví không còn đủ để kết hợp thanh toán acc #${meta.accountCode || ''}`,
            'refunded_insufficient_wallet'
          );
        }

        const { data: acc } = await supabaseAdmin
          .from('accounts')
          .select('id, code, title, price, stock, is_sold, accUsername, accPassword, accEmail, accPhone')
          .eq('id', meta.accountId)
          .maybeSingle();

        const currentStock = acc ? (acc.stock !== null && acc.stock !== undefined ? Number(acc.stock) : 1) : 0;
        if (!acc || acc.is_sold || currentStock < quantity) {
          return await refundBuyToWallet(`Nick #${meta.accountCode || ''} đã hết hàng`, 'refunded_out_of_stock');
        }

        const nextStock = Math.max(0, currentStock - quantity);
        let lockQuery = supabaseAdmin
          .from('accounts')
          .update({ stock: nextStock, is_sold: nextStock <= 0 })
          .eq('id', acc.id)
          .eq('is_sold', false);

        if (acc.stock === null || acc.stock === undefined) {
          lockQuery = lockQuery.is('stock', null);
        } else {
          lockQuery = lockQuery.eq('stock', acc.stock);
        }

        const { data: updatedRows, error: lockErr } = await lockQuery.select('id');
        if (lockErr || !updatedRows || updatedRows.length === 0) {
          return await refundBuyToWallet(`Nick #${acc.code || meta.accountCode || ''} vừa có người mua trước`, 'refunded_out_of_stock');
        }

        let finalBalance = Number(userRow?.balance) || 0;
        if (walletPortion > 0) {
          const deductRes = await deductWalletWithRetry(targetUserId, walletPortion);
          if (!deductRes.ok) {
            // Hoàn lại tồn kho vì ví không trừ được
            await supabaseAdmin
              .from('accounts')
              .update({ stock: currentStock, is_sold: false })
              .eq('id', acc.id);
            return await refundBuyToWallet(
              `Số dư ví đã thay đổi trước khi hoàn tất đơn mua acc #${acc.code || meta.accountCode || ''}`,
              'refunded_insufficient_wallet'
            );
          }
          finalBalance = deductRes.newBalance;
        }

        const isHybrid = walletPortion > 0;
        const paymentLabel = isHybrid
          ? `(Ví ${walletPortion.toLocaleString('vi-VN')}đ + QR ${paidQrAmount.toLocaleString('vi-VN')}đ)`
          : '(Quét mã QR)';

        const txId = `TX_BUY_QR_${orderCode}`;
        const { error: txErr } = await supabaseAdmin.from('transactions').upsert([{
          id: txId,
          user: orderUserName,
          action: `Mua đứt nick #${acc.code}${quantity > 1 ? ` (x${quantity})` : ''} ${paymentLabel}`,
          amount: totalPrice,
          date: dateStr,
          status: 'Thành công',
          type: 'buy_acc',
          accDetails: {
            code: acc.code,
            username: acc.accUsername || '',
            password: acc.accPassword || '',
            email: acc.accEmail || '',
            phone: acc.accPhone || '',
            paymentMethod: isHybrid ? 'hybrid' : 'qr',
            walletAmount: walletPortion,
            qrAmount: paidQrAmount,
            orderCode,
            transactionRef: txRef,
            userId: targetUserId,
            quantity,
            balanceAfter: finalBalance,
            fundAfter: Number(userRow?.rentFund) || 0,
          },
          created_at: nowIso,
        }], { onConflict: 'id' });
        if (txErr) {
          console.error('Lỗi upsert transactions buy_account:', txErr);
        }

        await supabaseAdmin
          .from('deposit_requests')
          .update({
            status: 'Thành công',
            amount: paidQrAmount,
            details: JSON.stringify({
              ...meta,
              outcome: 'fulfilled',
              txId,
              paid_amount: paidQrAmount,
              newBalance: finalBalance,
              transactionReference: txRef,
              paid_at: nowIso,
            }),
          })
          .eq('id', requestRecord.id);

        return new Response(JSON.stringify({ success: true, mode: 'buy_account', outcome: 'fulfilled', txId }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      // =========================================================================
      // NHÁNH RIÊNG: ĐẶT CÀY CUP & CÀY THUÊ QUA MÃ QR / KẾT HỢP VÍ + QR PAYOS
      // =========================================================================
      if (requestRecord.type === 'cup_boost' || requestRecord.type === 'boost_service') {
        let meta: any = {};
        try { meta = JSON.parse(requestRecord.details || '{}'); } catch (_e) { meta = {}; }

        const txRef = String(webhookData.transactionReference || orderCode);
        const walletPortion = Math.max(0, Math.floor(Number(meta.walletPortion) || 0));
        const expectedQr = Math.max(0, Math.floor(Number(meta.qrPortion || requestRecord.amount) || 0));
        const totalOrderAmount = Math.max(expectedQr + walletPortion, Math.floor(Number(meta.totalAmount || meta.amount) || 0));
        const paidQrAmount = amount || expectedQr;
        const isGuest = Boolean(meta.isGuest || !meta.userId || requestRecord.userId === 'BOOST_QR_GUEST');
        const reqId = String(meta.reqId || `BST_QR_${orderCode}`);
        const orderUserName = String(meta.userName || requestRecord.user || 'Khách');
        const packageTitle = String(meta.packageTitle || (requestRecord.type === 'cup_boost' ? 'Cày Cup theo map' : 'Dịch vụ cày thuê'));
        const now = new Date();
        const dateStr =
          now.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) +
          ' ' +
          now.toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
        const nowIso = now.toISOString();

        let finalBalance: number | undefined;
        let rentFundAfter = 0;

        if (walletPortion > 0 && !isGuest) {
          const refundBoostQrToWallet = async (reasonText: string) => {
            const { data: claimedDep } = await supabaseAdmin
              .from('deposit_requests')
              .update({
                status: 'Đã hoàn ví',
                amount: paidQrAmount,
                details: JSON.stringify({
                  ...meta,
                  outcome: 'refunded_insufficient_wallet',
                  refundReason: reasonText,
                  paid_amount: paidQrAmount,
                  transactionReference: txRef,
                  paid_at: nowIso,
                }),
              })
              .eq('id', requestRecord.id)
              .eq('status', 'Chờ duyệt')
              .select('id');
            if (!claimedDep || claimedDep.length === 0) {
              return new Response("Already processed", { status: 200 });
            }

            const { data: freshU } = await supabaseAdmin
              .from('users')
              .select('id, name, phone, balance, rentFund')
              .eq('id', meta.userId)
              .maybeSingle();
            if (freshU && paidQrAmount > 0) {
              const newBal = (Number(freshU.balance) || 0) + paidQrAmount;
              await supabaseAdmin.from('users').update({ balance: newBal }).eq('id', freshU.id);
              await supabaseAdmin.from('transactions').upsert([{
                id: `TX_BST_QR_RF_${orderCode}`,
                user: String(freshU.name || freshU.phone || orderUserName),
                action: `${reasonText} — Hoàn ${paidQrAmount.toLocaleString('vi-VN')}đ vào Ví Shop (QR #${orderCode})`,
                amount: -Math.abs(paidQrAmount),
                date: dateStr,
                status: 'Thành công',
                type: 'deposit_auto',
                accDetails: {
                  balanceAfter: newBal,
                  fundAfter: Number(freshU.rentFund) || 0,
                  orderCode,
                  transactionRef: txRef,
                  userId: freshU.id,
                  refundedInsufficientWallet: true,
                },
                created_at: nowIso,
              }], { onConflict: 'id' });
            }
            return new Response(JSON.stringify({ success: true, mode: requestRecord.type, outcome: 'refunded_insufficient_wallet' }), {
              headers: { ...corsHeaders, "Content-Type": "application/json" },
              status: 200,
            });
          };

          if (paidQrAmount < expectedQr) {
            return await refundBoostQrToWallet('Chuyển thiếu tiền QR cho đơn cày thuê');
          }
          const deductRes = await deductWalletWithRetry(String(meta.userId), walletPortion);
          if (!deductRes.ok) {
            return await refundBoostQrToWallet('Số dư ví đã thay đổi trước khi hoàn tất chuyển khoản QR');
          }
          finalBalance = deductRes.newBalance;
          rentFundAfter = Number(deductRes.userRow?.rentFund) || 0;
        }

        const isHybrid = walletPortion > 0 && !isGuest;
        const paymentLabel = isHybrid
          ? `(Ví ${walletPortion.toLocaleString('vi-VN')}đ + QR ${paidQrAmount.toLocaleString('vi-VN')}đ)`
          : '(Quét mã QR)';

        await supabaseAdmin
          .from('deposit_requests')
          .update({
            status: 'Thành công',
            amount: paidQrAmount,
            details: JSON.stringify({
              ...meta,
              outcome: 'fulfilled',
              paid_amount: paidQrAmount,
              total_amount: totalOrderAmount,
              wallet_amount: walletPortion,
              ...(finalBalance !== undefined ? { newBalance: finalBalance } : {}),
              transactionReference: txRef,
              paid_at: nowIso,
            }),
          })
          .eq('id', requestRecord.id);

        const infoObj: Record<string, any> = {
          loginMethod: meta.loginMethod || 'Không Cần',
          username: meta.username || '',
          password: meta.password || '',
          note: meta.note || '',
          amount: totalOrderAmount,
          quantity: Number(meta.quantity) || 1,
          serviceType: meta.serviceType || (requestRecord.type === 'cup_boost' ? 'cup' : 'rank'),
          isGuest,
          userId: isGuest ? null : (meta.userId || requestRecord.userId || null),
          paymentMethod: isHybrid ? 'hybrid' : 'qr',
          walletAmount: isHybrid ? walletPortion : 0,
          qrAmount: paidQrAmount,
          orderCode,
          transactionRef: txRef,
          ...(meta.urgency ? { urgency: meta.urgency, urgencyLabel: meta.urgencyLabel || '' } : {}),
          ...(meta.cupMaps ? { cupMaps: meta.cupMaps, totalMaps: meta.totalMaps || 0, cupSummary: meta.cupSummary || '', unitPrices: meta.unitPrices || {} } : {}),
          ...(meta.surcharge ? {
            surcharge: meta.surcharge,
            surchargePercent: meta.surchargePercent || 0,
            surchargeAmount: meta.surchargeAmount || 0,
            surchargeSummary: meta.surchargeSummary || '',
          } : {}),
        };

        const { error: boostUpsertErr } = await supabaseAdmin
          .from('boosting_requests')
          .upsert([{
            id: reqId,
            user: orderUserName,
            boostingId: Number(meta.boostingId) || (requestRecord.type === 'cup_boost' ? 900001 : 0),
            boostingTitle: packageTitle,
            date: dateStr,
            status: 'Chờ xử lý',
            info: JSON.stringify(infoObj),
            created_at: nowIso,
          }], { onConflict: 'id' });
        if (boostUpsertErr) {
          console.error(`Lỗi upsert boosting_requests ${requestRecord.type}:`, boostUpsertErr);
        }

        const txPayload: Record<string, any> = {
          id: `TX_BST_QR_${orderCode}`,
          user: orderUserName,
          action: `Đặt cày thuê: ${packageTitle} ${paymentLabel}`,
          amount: totalOrderAmount,
          date: dateStr,
          status: 'Thành công',
          type: 'boost',
          reqId,
          accDetails: {
            reqId,
            isGuest,
            paymentMethod: isHybrid ? 'hybrid' : 'qr',
            walletAmount: isHybrid ? walletPortion : 0,
            qrAmount: paidQrAmount,
            orderCode,
            transactionRef: txRef,
            userId: isGuest ? null : (meta.userId || requestRecord.userId || null),
            ...(finalBalance !== undefined ? { balanceAfter: finalBalance, fundAfter: rentFundAfter } : {}),
          },
          created_at: nowIso,
        };

        const { error: txUpsertErr } = await supabaseAdmin
          .from('transactions')
          .upsert([txPayload], { onConflict: 'id' });
        if (txUpsertErr) {
          if (String(txUpsertErr.message || '').includes('reqId')) {
            const { reqId: _omitReqId, ...txWithoutReqId } = txPayload;
            const { error: retryErr } = await supabaseAdmin
              .from('transactions')
              .upsert([txWithoutReqId], { onConflict: 'id' });
            if (retryErr) {
              console.error(`Lỗi upsert transactions ${requestRecord.type} (retry):`, retryErr);
            }
          } else {
            console.error(`Lỗi upsert transactions ${requestRecord.type}:`, txUpsertErr);
          }
        }

        return new Response(JSON.stringify({ success: true, mode: requestRecord.type, reqId }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      // =========================================================================
      // NHÁNH CŨ: NẠP TIỀN MUA ACC / CHƠI VÒNG QUAY TRÊN SHOP
      // =========================================================================
      const { data: user } = await supabaseAdmin
        .from('users')
        .select('*')
        .eq('id', requestRecord.userId)
        .single()

      if (user) {
        let requestBonusAmount = requestRecord.bonusAmount || 0;
        let requestVoucherSpins = requestRecord.voucherSpins || 0;
        const requestVoucherCode = requestRecord.voucherCode || null;

        if (amount < requestRecord.amount) {
           requestBonusAmount = 0;
           requestVoucherSpins = 0;
        }

        let successDetails = `Thanh toán thành công (Mã GD: ${webhookData.transactionReference})`;
        if (requestVoucherCode) {
          if (amount < requestRecord.amount) {
            successDetails += ` - Đã HỦY Voucher ${requestVoucherCode} do chuyển thiếu tiền!`;
          } else {
            successDetails += ` - Đã áp dụng Voucher: ${requestVoucherCode} (Thưởng +${requestBonusAmount}đ, +${requestVoucherSpins} lượt)`;
          }
        }

        await supabaseAdmin
          .from('deposit_requests')
          .update({ 
            status: 'Thành công',
            details: successDetails
          })
          .eq('id', requestRecord.id)

        const { data: configData } = await supabaseAdmin.from('site_config').select('*').eq('id', 'deposit_bonus').single()
        const minAmount = configData?.value?.minAmount || 20000;
        const spinsPerMinAmount = configData?.value?.bonusSpins || 1;

        const bonusSpins = Math.floor(amount / minAmount) * spinsPerMinAmount + requestVoucherSpins;
        const newBalance = user.balance + amount + requestBonusAmount;
        const newSpins = (user.spins || 0) + bonusSpins;
        
        await supabaseAdmin
          .from('users')
          .update({ balance: newBalance, spins: newSpins })
          .eq('id', user.id)

        const now = new Date();
        const dateStr = now.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) + ' ' + now.toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

        let actionStr = `Nạp chuyển khoản tự động`;
        if (requestVoucherCode) {
          actionStr += ` (Mã KM: ${requestVoucherCode} +${requestBonusAmount}đ)`;
        }
        await supabaseAdmin.from('transactions').insert([{
          id: `TX_PAYOS_${Date.now()}`,
          user: user.name || user.phone || 'Khách Vô Danh',
          action: actionStr,
          amount: -Math.abs(amount + requestBonusAmount),
          date: dateStr,
          status: 'Thành công',
          type: 'deposit_auto',
          accDetails: { balanceAfter: newBalance, fundAfter: user.rentFund || 0 }
        }])
      }
    }

    return new Response(JSON.stringify({ success: true }), { 
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200 
    })

  } catch (error) {
    console.error("Lỗi Webhook PayOS:", error)
    return new Response(JSON.stringify({ success: true, error: error.message }), { headers: corsHeaders, status: 200 })
  }
})
