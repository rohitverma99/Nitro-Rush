// ============================================================================
// legal_config.js — Centralized Legal, Support & App Identity Configuration
// Single source of truth used across Settings, Legal Modals, Bug Reports,
// Data Deletion, and About Game. Zero hardcoded secrets or placeholder URLs!
// ============================================================================

export const LEGAL_CONFIG = {
  gameName: 'Nitro Rush 3D',
  developerName: 'Retro Games',
  supportEmail: 'nitrorush.support@gmail.com',
  packageId: 'com.nitrorush.game',
  platform: 'Android',
  // Matches android/app/build.gradle (versionName "1.1", versionCode 2)
  appVersion: '1.1',
  versionCode: 2,
  effectiveDate: 'December 28, 2026',

  // Verified live Cloudflare Workers public legal & support website.
  // Offline locally bundled policies remain available inside the app at all times.
  publicUrls: {
    home: 'https://odd-bird-ba39.nitrorush-support.workers.dev',
    privacyPolicy: 'https://odd-bird-ba39.nitrorush-support.workers.dev/privacy',
    terms: 'https://odd-bird-ba39.nitrorush-support.workers.dev/terms',
    support: 'https://odd-bird-ba39.nitrorush-support.workers.dev/support',
    dataDeletion: 'https://odd-bird-ba39.nitrorush-support.workers.dev/data-deletion',
  },

  // Verified official third-party policy links
  externalReferences: {
    googlePrivacy: 'https://policies.google.com/privacy',
    googleAdsTech: 'https://policies.google.com/technologies/ads',
    googleAdMob: 'https://support.google.com/admob/answer/6128543',
    renderPrivacy: 'https://render.com/privacy',
  },
};

export const SUPPORT_CATEGORIES = [
  { id: 'general', label: 'General Support', icon: '💬', subjectLabel: 'General Support' },
  { id: 'multiplayer', label: 'Multiplayer Issues', icon: '🌐', subjectLabel: 'Multiplayer Issue' },
  { id: 'crashes', label: 'Game Crashes and Bugs', icon: '🐞', subjectLabel: 'Crash or Bug Report' },
  { id: 'rewards', label: 'Missing Coins and Rewards', icon: '🪙', subjectLabel: 'Missing Coins / Reward' },
  { id: 'install', label: 'Installation Issues', icon: '📦', subjectLabel: 'Installation Issue' },
  { id: 'progress', label: 'Saved Game Progress', icon: '💾', subjectLabel: 'Saved Game Progress' },
  { id: 'privacy', label: 'Privacy and Data Deletion Requests', icon: '🔒', subjectLabel: 'Data Deletion Request' },
  { id: 'feedback', label: 'Suggestions and Feedback', icon: '💡', subjectLabel: 'Suggestion / Feedback' },
];

export function buildSupportEmailBody({ categoryLabel, description = '', androidVersion = '', deviceModel = '' } = {}) {
  const lines = [
    'Hello Retro Games Support,',
    '',
    'I am contacting you regarding Nitro Rush 3D.',
    '',
    `Game Version: ${LEGAL_CONFIG.appVersion} (Build ${LEGAL_CONFIG.versionCode})`,
    `Issue Category: ${categoryLabel || 'General Support'}`,
  ];
  if (androidVersion) lines.push(`Android Version: ${String(androidVersion).slice(0, 40)}`);
  if (deviceModel) lines.push(`Device Model: ${String(deviceModel).slice(0, 60)}`);
  lines.push('');
  lines.push('Issue Description:');
  lines.push(description ? String(description).trim().slice(0, 2000) : '[Please describe your issue here]');
  lines.push('');
  lines.push('Thank you.');
  return lines.join('\n');
}

export function buildMailtoUrl({ subject, body }) {
  const to = LEGAL_CONFIG.supportEmail;
  const s = encodeURIComponent(String(subject || `${LEGAL_CONFIG.gameName} — Support`));
  const b = encodeURIComponent(String(body || ''));
  return `mailto:${to}?subject=${s}&body=${b}`;
}

export function getCategoryMailto(categoryId) {
  const cat = SUPPORT_CATEGORIES.find((c) => c.id === categoryId) || SUPPORT_CATEGORIES[0];
  return buildMailtoUrl({
    subject: `${LEGAL_CONFIG.gameName} — ${cat.subjectLabel}`,
    body: buildSupportEmailBody({ categoryLabel: cat.label }),
  });
}

export function getDataDeletionMailto() {
  return buildMailtoUrl({
    subject: `${LEGAL_CONFIG.gameName} — Data Deletion Request`,
    body: [
      'Hello Retro Games Support,',
      '',
      'I would like to request deletion of any applicable personal data associated with my use of Nitro Rush 3D.',
      '',
      `Game Version: ${LEGAL_CONFIG.appVersion} (Build ${LEGAL_CONFIG.versionCode})`,
      'Additional details (optional — please do NOT include sensitive personal information):',
      '[Enter any details here]',
      '',
      'Thank you.',
    ].join('\n'),
  });
}
