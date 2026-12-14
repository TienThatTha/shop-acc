import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const MAX_KYC_BYTES = 1.5 * 1024 * 1024; // 1.5 MB
const KYC_MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function escapeTelegramHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function parseImageDataUrl(dataUrl: unknown) {
  const m = String(dataUrl ?? '').match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!m) return null;
  const rawMime = m[1].toLowerCase();
  const mime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  const b64 = m[2].replace(/\s+/g, '');
  const approxBytes = Math.floor((b64.length * 3) / 4);
  if (approxBytes <= 0 || approxBytes > MAX_KYC_BYTES) return null;

  const binStr = atob(b64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return { mime, ext: KYC_MIME_TO_EXT[mime] || 'jpg', bytes };
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function verifySupabaseUser(req: Request, supabaseAdmin: ReturnType<typeof createClient>) {
  const authHeader = req.headers.get('Authorization') || req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;

  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !user?.id) return null;

  const { data: userRow, error: rowErr } = await supabaseAdmin
    .from('users')
    .select('id, role, is_locked, name, phone')
    .eq('id', user.id)
    .single();
  if (rowErr || !userRow || userRow.is_locked) return null;
  return userRow;
}

function jsonWithCors(body: Record<string, unknown>, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

// BỘ KHÓA BẢO MẬT CORS (Bắt buộc phải có để React có thể gọi được)
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  // 1. XỬ LÝ TRUY CẬP CORS TỪ TRÌNH DUYỆT WEB
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  )
  
  const BOT_TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? '';
  const CHAT_ID = Deno.env.get('TELEGRAM_CHAT_ID') ?? '';

  try {
    const payload = await req.json();

    // =====================================================================
    // TRƯỜNG HỢP 1: TỪ WEBSITE BÁO LÊN (Khách vừa tạo lệnh nạp)
    // =====================================================================
    if (payload.type === 'new_request') {
      const { requestId } = payload;

      // Truy vấn thông tin lệnh nạp
      const { data: reqData } = await supabaseAdmin
        .from('deposit_requests')
        .select('*')
        .eq('id', requestId)
        .single();

      if (reqData) {
        // Truy vấn SĐT từ bảng Users
        const { data: userData } = await supabaseAdmin
            .from('users')
            .select('phone')
            .eq('id', reqData.userId)
            .single();

        const phoneStr = userData?.phone || 'Không rõ';

        const messageText = `🔔 <b>CÓ LỆNH NẠP MỚI</b>\n\n👤 Khách hàng: ${reqData.user}\n📱 SĐT: ${phoneStr}\n💰 Số tiền báo: <b>${reqData.amount.toLocaleString('vi-VN')}đ</b>\n🏦 Thanh toán tự động`;

        const inlineKeyboard = {
          inline_keyboard: [[
            { text: '✅ DUYỆT CỘNG', callback_data: `approve_${requestId}` },
            { text: '❌ TỪ CHỐI', callback_data: `reject_${requestId}` }
          ]]
        };

        // Gửi sang Telegram
        const tgResponse = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: CHAT_ID,
            text: messageText,
            parse_mode: 'HTML',
            reply_markup: inlineKeyboard
          })
        });

        // Lưu message_id để sau này có thể xóa
        const tgData = await tgResponse.json();
        if (tgData.ok && tgData.result?.message_id) {
          await supabaseAdmin
            .from('deposit_requests')
            .update({ telegram_message_id: tgData.result.message_id })
            .eq('id', requestId);
        }
      }
      return new Response(JSON.stringify({ success: true }), { status: 200, headers: corsHeaders });
    }

    // =====================================================================
    // TRƯỜNG HỢP: LƯU ẢNH MẶT & CCCD THUÊ NICK VỀ TELEGRAM ADMIN (0 MB R2/DB)
    // =====================================================================
    if (payload.type === 'rent_kyc_upload') {
      const userRow = await verifySupabaseUser(req, supabaseAdmin);
      if (!userRow) {
        return jsonWithCors({ ok: false, error: 'Vui lòng đăng nhập lại để gửi ảnh xác minh' }, 401);
      }
      if (!BOT_TOKEN || !CHAT_ID) {
        return jsonWithCors({ ok: false, error: 'Thiếu cấu hình TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID' }, 503);
      }

      const face = parseImageDataUrl(payload.faceDataUrl);
      const cccd = parseImageDataUrl(payload.cccdDataUrl);
      if (!face || !cccd) {
        return jsonWithCors({ ok: false, error: 'Ảnh khuôn mặt và CCCD phải hợp lệ (tối đa 1.5MB/ảnh)' }, 400);
      }

      const meta = (payload.orderMeta && typeof payload.orderMeta === 'object') ? payload.orderMeta : {};
      const rentReqId = escapeTelegramHtml(String(meta.rentReqId || `RNT${Date.now()}`).slice(0, 40));
      const userName = escapeTelegramHtml(String(meta.userName || userRow.name || 'Khách hàng').slice(0, 80));
      const phone = escapeTelegramHtml(String(meta.phone || userRow.phone || '—').slice(0, 25));
      const contactChannel = escapeTelegramHtml(String(meta.contactChannel || '—').slice(0, 250));
      const accCode = escapeTelegramHtml(String(meta.accCode || '—').slice(0, 40));
      const time = escapeTelegramHtml(String(meta.time || '—').slice(0, 60));
      const depositNum = Number(meta.depositAmount) || 1000000;
      const depositStr = depositNum.toLocaleString('vi-VN');

      const caption = [
        '🪪 <b>HỒ SƠ XÁC MINH THUÊ NICK (DUYỆT TAY)</b>',
        '',
        `🆔 Mã đơn: <code>${rentReqId}</code>`,
        `👤 Khách hàng: <b>${userName}</b>`,
        `📱 SĐT: <code>${phone}</code>`,
        `💬 Zalo/FB cấp TK/MK: ${contactChannel}`,
        `🎮 Tài khoản: <b>#${accCode}</b> (${time})`,
        `💰 Tiền cọc: <b>${depositStr}đ</b> (chỉ hoàn sau 5 ngày kể từ lần thuê cuối)`,
        '📎 Ảnh 1: Khuôn mặt · Ảnh 2: CCCD',
      ].join('\n').slice(0, 1020);

      const formData = new FormData();
      formData.append('chat_id', CHAT_ID);
      formData.append('media', JSON.stringify([
        { type: 'photo', media: 'attach://face_photo', caption, parse_mode: 'HTML' },
        { type: 'photo', media: 'attach://cccd_photo' },
      ]));
      formData.append('face_photo', new Blob([face.bytes], { type: face.mime }), `face.${face.ext}`);
      formData.append('cccd_photo', new Blob([cccd.bytes], { type: cccd.mime }), `cccd.${cccd.ext}`);

      const tgResponse = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMediaGroup`, {
        method: 'POST',
        body: formData,
      });
      const tgData = await tgResponse.json();
      if (!tgData?.ok || !Array.isArray(tgData.result) || tgData.result.length < 2) {
        return jsonWithCors(
          { ok: false, error: tgData?.description || 'Telegram không nhận được ảnh xác minh' },
          502
        );
      }

      const pickLargestFileId = (msg: { photo?: Array<{ file_id?: string }> }) => {
        const photos = Array.isArray(msg?.photo) ? msg.photo : [];
        return photos.length > 0 ? String(photos[photos.length - 1]?.file_id || '') : '';
      };

      const faceFileId = pickLargestFileId(tgData.result[0]);
      const cccdFileId = pickLargestFileId(tgData.result[1]);
      if (!faceFileId || !cccdFileId) {
        return jsonWithCors({ ok: false, error: 'Thiếu file_id trả về từ Telegram' }, 502);
      }

      const messageIds = tgData.result.map((m: { message_id?: number }) => m?.message_id).filter(Boolean);
      return jsonWithCors({ ok: true, faceFileId, cccdFileId, messageIds });
    }

    // =====================================================================
    // TRƯỜNG HỢP: ADMIN XEM LẠI ẢNH MẶT / CCCD TỪ TELEGRAM
    // =====================================================================
    if (payload.type === 'rent_kyc_get') {
      const userRow = await verifySupabaseUser(req, supabaseAdmin);
      if (!userRow || String(userRow.role || '').toLowerCase() !== 'admin') {
        return jsonWithCors({ ok: false, error: 'Chỉ Quản trị viên mới có quyền xem ảnh xác minh' }, 403);
      }
      if (!BOT_TOKEN) {
        return jsonWithCors({ ok: false, error: 'Thiếu cấu hình TELEGRAM_BOT_TOKEN' }, 503);
      }

      const fileId = String(payload.fileId ?? '').trim();
      if (!/^[A-Za-z0-9_-]{10,200}$/.test(fileId)) {
        return jsonWithCors({ ok: false, error: 'Mã file Telegram không hợp lệ' }, 400);
      }

      const metaRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getFile?file_id=${encodeURIComponent(fileId)}`);
      const metaData = await metaRes.json();
      const filePath = metaData?.ok ? metaData?.result?.file_path : '';
      if (!filePath) {
        return jsonWithCors({ ok: false, error: metaData?.description || 'Không tìm thấy ảnh trên Telegram' }, 404);
      }

      const fileRes = await fetch(`https://api.telegram.org/file/bot${BOT_TOKEN}/${filePath}`);
      if (!fileRes.ok) {
        return jsonWithCors({ ok: false, error: 'Không thể tải tệp ảnh từ Telegram' }, 502);
      }

      const bytes = new Uint8Array(await fileRes.arrayBuffer());
      const lowerPath = String(filePath).toLowerCase();
      const mime = lowerPath.endsWith('.png')
        ? 'image/png'
        : lowerPath.endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg';

      return jsonWithCors(
        { ok: true, mime, base64: bytesToBase64(bytes) },
        200,
        { 'Cache-Control': 'private, no-store' }
      );
    }

    // =====================================================================
    // TRƯỜNG HỢP: KHÁCH HỦY ĐƠN NẠP -> XÓA TIN NHẮN TRÊN TELEGRAM
    // =====================================================================
    if (payload.type === 'delete_request') {
      const { requestId } = payload;
      
      // Lấy telegram_message_id + thông tin đơn từ database
      const { data: reqData } = await supabaseAdmin
        .from('deposit_requests')
        .select('telegram_message_id, amount, user')
        .eq('id', requestId)
        .single();

      if (reqData && reqData.telegram_message_id) {
        // KHÔNG XÓA - Cập nhật tin nhắn thành "Khách đã hủy" để Admin vẫn thấy lịch sử
        await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/editMessageText`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: CHAT_ID,
            message_id: reqData.telegram_message_id,
            text: `🚫 <b>KHÁCH ĐÃ TỰ HỦY ĐƠN</b>\n\n👤 Khách hàng: ${reqData.user}\n💰 Số tiền: <b>${(reqData.amount || 0).toLocaleString('vi-VN')}đ</b>\n\n⚠️ Khách đã bấm hủy đơn nạp này. Không cần thao tác thêm.`,
            parse_mode: 'HTML'
          })
        });
      }
      return new Response(JSON.stringify({ success: true }), { status: 200, headers: corsHeaders });
    }

    // =====================================================================
    // TRƯỜNG HỢP: THÔNG BÁO CHUNG TỪ HỆ THỐNG (THAY CHO EMAIL)
    // =====================================================================
    if (payload.type === 'admin_alert') {
      const { actionName, detailMessage } = payload;
      const alertText = `🚨 <b>THÔNG BÁO TỪ HỆ THỐNG</b>\n\n📌 <b>${actionName}</b>\n📝 ${detailMessage}`;
      
      await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: CHAT_ID,
          text: alertText,
          parse_mode: 'HTML'
        })
      });
      
      return new Response(JSON.stringify({ success: true }), { status: 200, headers: corsHeaders });
    }

    // =====================================================================
    // TRƯỜNG HỢP: ADMIN DUYỆT TAY TRÊN WEB -> CẬP NHẬT TIN NHẮN TELEGRAM
    // =====================================================================
    if (payload.type === 'web_approved') {
      const { requestId } = payload;

      // Lấy telegram_message_id và thông tin đơn nạp
      const { data: reqData } = await supabaseAdmin
        .from('deposit_requests')
        .select('telegram_message_id, amount, user')
        .eq('id', requestId)
        .single();

      if (reqData && reqData.telegram_message_id) {
        // Cập nhật tin nhắn trên Telegram: xóa nút và đổi nội dung thành "Đã duyệt"
        await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/editMessageText`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: CHAT_ID,
            message_id: reqData.telegram_message_id,
            text: `✅ <b>ĐÃ DUYỆT TRÊN WEB</b>\n\nTiền nạp ${reqData.amount.toLocaleString('vi-VN')}đ đã được Admin duyệt thủ công và cộng vào tài khoản khách ${reqData.user}.`,
            parse_mode: 'HTML'
          })
        });
      }

      return new Response(JSON.stringify({ success: true }), { status: 200, headers: corsHeaders });
    }

    // =====================================================================
    // TRƯỜNG HỢP: ADMIN TỪ CHỐI TRÊN WEB -> CẬP NHẬT TIN NHẮN TELEGRAM
    // =====================================================================
    if (payload.type === 'web_rejected') {
      const { requestId } = payload;

      const { data: reqData } = await supabaseAdmin
        .from('deposit_requests')
        .select('telegram_message_id, amount, user')
        .eq('id', requestId)
        .single();

      if (reqData && reqData.telegram_message_id) {
        await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/editMessageText`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: CHAT_ID,
            message_id: reqData.telegram_message_id,
            text: `❌ <b>ĐÃ TỪ CHỐI TRÊN WEB</b>\n\nLệnh nạp ${reqData.amount.toLocaleString('vi-VN')}đ của khách ${reqData.user} đã bị Admin từ chối thủ công.`,
            parse_mode: 'HTML'
          })
        });
      }

      return new Response(JSON.stringify({ success: true }), { status: 200, headers: corsHeaders });
    }

    // =====================================================================
    // TRƯỜNG HỢP 2: TỪ TELEGRAM BÁO VỀ (Bạn vừa bấm nút Duyệt/Từ chối)
    // =====================================================================
    if (payload.callback_query) {
      const callbackQuery = payload.callback_query;
      const data = callbackQuery.data; 
      const messageId = callbackQuery.message.message_id;
      
      // Tách action và requestId an toàn (tránh lỗi nếu ID chứa dấu _)
      const separatorIndex = data.indexOf('_');
      const action = data.substring(0, separatorIndex);
      const requestId = data.substring(separatorIndex + 1);

      const { data: reqData } = await supabaseAdmin.from('deposit_requests').select('*').eq('id', requestId).single();

      if (reqData && reqData.status === 'Chờ duyệt') {
        if (action === 'approve') {
          // 1. Cập nhật đơn nạp thành Thành Công
          await supabaseAdmin.from('deposit_requests').update({ status: 'Thành công' }).eq('id', requestId);
          
          // 2. Cộng tiền cho User
          const { data: userTarget, error: userError } = await supabaseAdmin.from('users').select('*').eq('id', reqData.userId).single();
          if (userError || !userTarget) {
            throw new Error(userError?.message || "Không tìm thấy thông tin khách hàng!");
          }
          
          if (userTarget) {
              const newBalance = userTarget.balance + reqData.amount;
              const bonusSpins = Math.floor(reqData.amount / 20000);
              const newSpins = (userTarget.spins || 0) + bonusSpins;

              // Chỉ cập nhật balance và spins (Quỹ rentFund giữ nguyên không thay đổi khi nạp ví chính)
              const { error: updateError } = await supabaseAdmin.from('users').update({ 
                balance: newBalance,
                spins: newSpins
              }).eq('id', userTarget.id);

              if (updateError) {
                throw updateError;
              }

              // Xử lý múi giờ Việt Nam
              const now = new Date();
              const dateStr = now.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) + ' ' + now.toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

              // 3. Ghi Lịch sử Giao dịch
              await supabaseAdmin.from('transactions').insert([{
                id: `TX_BOT_${Date.now()}`,
                user: userTarget.name || userTarget.phone || 'Khách Vô Danh',
                action: `Nạp tiền (Duyệt nhanh qua Telegram)`,
                amount: -Math.abs(reqData.amount),
                date: dateStr,
                status: 'Thành công',
                type: 'deposit_manual',
                accDetails: { balanceAfter: newBalance, fundAfter: userTarget.rentFund || 0 }
              }]);
          }

          // 4. Cập nhật lại tin nhắn Telegram (Xóa nút đi)
          await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/editMessageText`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: CHAT_ID, message_id: messageId, text: `✅ <b>ĐÃ DUYỆT (TỰ ĐỘNG CỘNG TIỀN)</b>\n\nTiền nạp ${reqData.amount.toLocaleString('vi-VN')}đ đã được cộng vào tài khoản khách ${reqData.user}.`, parse_mode: 'HTML' })
          });

          // 5. Phản hồi callback để Telegram tắt loading trên nút
          await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/answerCallbackQuery`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ callback_query_id: callbackQuery.id, text: "✅ Đã duyệt và cộng tiền thành công!" })
          });

        } else if (action === 'reject') {
          // Xử lý nút Từ chối
          await supabaseAdmin.from('deposit_requests').update({ status: 'Từ chối' }).eq('id', requestId);
          
          await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/editMessageText`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: CHAT_ID, message_id: messageId, text: `❌ <b>ĐÃ TỪ CHỐI</b>\n\nLệnh nạp ${reqData.amount.toLocaleString('vi-VN')}đ của khách ${reqData.user} đã bị hủy bỏ.`, parse_mode: 'HTML' })
          });

          // Phản hồi callback để Telegram tắt loading trên nút
          await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/answerCallbackQuery`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ callback_query_id: callbackQuery.id, text: "❌ Đã từ chối lệnh nạp." })
          });
        }
      } else {
         // Thông báo nếu lỡ bấm 2 lần hoặc đơn không tồn tại
         await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/answerCallbackQuery`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ callback_query_id: callbackQuery.id, text: "Lệnh này đã được xử lý hoặc không còn tồn tại!", show_alert: true })
          });
      }

      return new Response("OK", { status: 200, headers: corsHeaders });
    }

    return new Response("No valid payload", { status: 200, headers: corsHeaders });

  } catch (err) {
    console.error("Lỗi Bot:", err);
    return new Response(JSON.stringify({ error: err.message }), { status: 400, headers: corsHeaders });
  }
})