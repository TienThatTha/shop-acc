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

      if (requestRecord.status === 'Thành công') {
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
        const paidAmount = amount || Number(meta.amount) || Number(requestRecord.amount) || 0;
        const reqId = String(meta.topupReqId || `TOPUP_QR_${orderCode}`);
        const orderUserName = String(meta.userName || requestRecord.user || 'Khách QR');
        const packageTitle = String(meta.packageTitle || `Nạp Zingspeed Mobile -5% (${paidAmount.toLocaleString('vi-VN')}đ)`);
        const now = new Date();
        const dateStr =
          now.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) +
          ' ' +
          now.toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
        const nowIso = now.toISOString();

        await supabaseAdmin
          .from('deposit_requests')
          .update({
            status: 'Thành công',
            amount: paidAmount,
            details: JSON.stringify({
              ...meta,
              paid_amount: paidAmount,
              transactionReference: txRef,
              paid_at: nowIso,
            }),
          })
          .eq('id', requestRecord.id);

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
