export const BOOST_URGENCY_QUESTION = 'Bạn có cần gấp không?';

export const BOOST_URGENCY_OPTIONS = [
  {
    id: 'urgent',
    title: 'Gấp',
    subtitle: 'Chạy ngầm + Lives',
    fullLabel: 'Gấp (chạy ngầm + lives)',
  },
  {
    id: 'chill',
    title: 'Chill đi',
    subtitle: 'Chỉ Lives',
    fullLabel: 'Chill đi (chỉ Lives)',
  },
];

export const BOOST_URGENCY_ERROR_MESSAGE =
  'Vui lòng chọn bạn có cần gấp không: Gấp (chạy ngầm + lives) hoặc Chill đi (chỉ Lives).';

export function isValidBoostUrgency(value) {
  return value === 'urgent' || value === 'chill';
}

export function getBoostUrgencyOption(value) {
  if (!isValidBoostUrgency(value)) return null;
  return BOOST_URGENCY_OPTIONS.find((opt) => opt.id === value) || null;
}

export function parseBoostRequestInfo(rawInfo) {
  if (typeof rawInfo === 'string') {
    try {
      const parsed = JSON.parse(rawInfo);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  if (rawInfo && typeof rawInfo === 'object' && !Array.isArray(rawInfo)) {
    return rawInfo;
  }
  return {};
}

export function resolveBoostUrgency(infoOrRaw) {
  const info = parseBoostRequestInfo(infoOrRaw);
  const byId = getBoostUrgencyOption(info.urgency);
  if (byId) return byId;

  if (typeof info.urgencyLabel === 'string' && info.urgencyLabel.trim()) {
    const normalized = info.urgencyLabel.trim().toLowerCase();
    if (normalized.includes('gấp')) return getBoostUrgencyOption('urgent');
    if (normalized.includes('chill')) return getBoostUrgencyOption('chill');
  }

  return null;
}

export function buildBoostUrgencyPayload(urgency) {
  const option = getBoostUrgencyOption(urgency);
  if (!option) return {};
  return {
    urgency: option.id,
    urgencyLabel: option.fullLabel,
  };
}

export function validateBoostUrgency(urgency) {
  const option = getBoostUrgencyOption(urgency);
  if (!option) {
    return {
      valid: false,
      error: BOOST_URGENCY_ERROR_MESSAGE,
      option: null,
    };
  }
  return {
    valid: true,
    error: null,
    option,
  };
}
