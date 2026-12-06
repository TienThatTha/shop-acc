export const CUSTOM_GAME_OPTION = '__custom__';

export const GAME_PRESETS = [
  {
    name: 'Zingspeed Mobile',
    avatar: '/game-icons/zingspeed-mobile.jpg',
    aliases: ['zingspeed', 'zingspeed mobile', 'zing speed', 'zsm'],
  },
  {
    name: 'Liên Quân Mobile',
    avatar: '/game-icons/lien-quan-mobile.jpg',
    aliases: ['liên quân', 'lien quan', 'liên quân mobile', 'lien quan mobile', 'lqm', 'aov'],
  },
  {
    name: 'Mộng Thiên Huyễn',
    avatar: '/mongthienhuyen.jpg',
    aliases: ['mộng thiên huyễn', 'mong thien huyen', 'mth'],
  },
  {
    name: 'Free Fire',
    avatar: '/game-icons/free-fire.jpg',
    aliases: ['free fire', 'ff'],
  },
  {
    name: 'PUBG Mobile',
    avatar: '/game-icons/pubg-mobile.jpg',
    aliases: ['pubg', 'pubg mobile', 'pubg mobile vn'],
  },
  {
    name: 'LMHT: Tốc Chiến',
    avatar: '/game-icons/toc-chien.jpg',
    aliases: ['tốc chiến', 'toc chien', 'wild rift', 'lmht: tốc chiến'],
  },
  {
    name: 'Genshin Impact',
    avatar: '/game-icons/genshin-impact.jpg',
    aliases: ['genshin', 'genshin impact'],
  },
  {
    name: 'Roblox',
    avatar: '/game-icons/roblox.jpg',
    aliases: ['roblox', 'roblox vn'],
  },
];

export function findGamePreset(name) {
  if (!name || typeof name !== 'string') return null;
  const normalized = name.trim().toLowerCase();
  if (!normalized) return null;
  return (
    GAME_PRESETS.find(
      (preset) =>
        preset.name.toLowerCase() === normalized ||
        preset.aliases.some((alias) => alias.toLowerCase() === normalized)
    ) || null
  );
}

export function isPresetGameAvatar(avatar) {
  return (
    typeof avatar === 'string' &&
    (avatar.startsWith('/game-icons/') || avatar === '/mongthienhuyen.jpg')
  );
}

export function buildGameOptions(accountsDb = [], boostingDb = [], getGameInfo) {
  const optionsMap = new Map();

  for (const preset of GAME_PRESETS) {
    optionsMap.set(preset.name.toLowerCase(), {
      name: preset.name,
      avatar: preset.avatar,
      isPreset: true,
    });
  }

  const scanItem = (item) => {
    if (!item || !item.game) return;
    const info = typeof getGameInfo === 'function' ? getGameInfo(item.game) : { name: item.game, avatar: null };
    const cleanName = String(info?.name || '').trim();
    if (!cleanName) return;
    const key = cleanName.toLowerCase();
    const existing = optionsMap.get(key);
    if (!existing) {
      const preset = findGamePreset(cleanName);
      optionsMap.set(key, {
        name: cleanName,
        avatar: info?.avatar || preset?.avatar || null,
        isPreset: Boolean(preset),
      });
    } else if (!existing.avatar && info?.avatar) {
      optionsMap.set(key, { ...existing, avatar: info.avatar });
    }
  };

  if (Array.isArray(accountsDb)) accountsDb.forEach(scanItem);
  if (Array.isArray(boostingDb)) boostingDb.forEach(scanItem);

  return Array.from(optionsMap.values());
}
