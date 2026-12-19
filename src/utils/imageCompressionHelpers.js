let _cachedPreferredImageType = null;

export const resetPreferredUploadImageTypeCache = () => {
  _cachedPreferredImageType = null;
};

export const detectWebpEncodeSupport = (doc = typeof document !== 'undefined' ? document : null) => {
  if (!doc || typeof doc.createElement !== 'function') return false;
  try {
    const canvas = doc.createElement('canvas');
    if (!canvas || typeof canvas.toDataURL !== 'function') return false;
    canvas.width = 2;
    canvas.height = 2;
    const dataUrl = canvas.toDataURL('image/webp', 0.85);
    return typeof dataUrl === 'string' && dataUrl.startsWith('data:image/webp');
  } catch {
    return false;
  }
};

export const getPreferredUploadImageType = (doc) => {
  if (doc !== undefined) {
    return detectWebpEncodeSupport(doc) ? 'image/webp' : 'image/jpeg';
  }
  if (_cachedPreferredImageType) return _cachedPreferredImageType;
  _cachedPreferredImageType = detectWebpEncodeSupport() ? 'image/webp' : 'image/jpeg';
  return _cachedPreferredImageType;
};

const COMPRESSION_PRESETS = {
  account: {
    maxSizeMB: 0.7,
    maxWidthOrHeight: 1920,
    useWebWorker: true,
    initialQuality: 0.9,
    alwaysKeepResolution: true,
  },
  icon: {
    maxSizeMB: 0.35,
    maxWidthOrHeight: 1024,
    useWebWorker: true,
    initialQuality: 0.9,
    alwaysKeepResolution: true,
  },
  avatar: {
    maxSizeMB: 0.2,
    maxWidthOrHeight: 512,
    useWebWorker: true,
    initialQuality: 0.88,
    alwaysKeepResolution: true,
  },
  chat: {
    maxSizeMB: 0.35,
    maxWidthOrHeight: 1440,
    useWebWorker: true,
    initialQuality: 0.86,
    alwaysKeepResolution: true,
  },
};

export const getShopImageCompressionOptions = (preset = 'account', doc) => {
  const base = COMPRESSION_PRESETS[preset] || COMPRESSION_PRESETS.account;
  return {
    ...base,
    fileType: getPreferredUploadImageType(doc),
  };
};

export const normalizeCompressionOptions = (options = {}, doc) => {
  const normalized = { ...options };
  if (normalized.fileType === 'image/webp') {
    normalized.fileType = getPreferredUploadImageType(doc);
  }
  if (normalized.alwaysKeepResolution === undefined) {
    normalized.alwaysKeepResolution = true;
  }
  return normalized;
};

export const shouldRetryAsJpeg = (requestedOptions, compressedFile) => {
  const requestedType = requestedOptions?.fileType;
  const wantsLossy = requestedType === 'image/webp' || requestedType === 'image/jpeg';
  return wantsLossy && compressedFile?.type === 'image/png';
};
