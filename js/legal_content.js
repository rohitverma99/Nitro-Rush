// ============================================================================
// legal_content.js — Offline-Bundled Privacy Policy & Terms & Conditions
// Accurately reflects the actual Nitro Rush 3D source code audit.
// Zero invented business addresses, phone numbers, retention guarantees, or URLs.
// ============================================================================

import { LEGAL_CONFIG } from './legal_config.js';

export const PRIVACY_POLICY_SECTIONS = [
  {
    heading: '1. Introduction & Developer Identity',
    body: `This Privacy Policy explains how ${LEGAL_CONFIG.developerName} ("we", "us") handles information in ${LEGAL_CONFIG.gameName} (Android package: ${LEGAL_CONFIG.packageId}). We do not require account registration to play. Effective Date: ${LEGAL_CONFIG.effectiveDate}. Contact: ${LEGAL_CONFIG.supportEmail}.`,
  },
  {
    heading: '2. Information Processed',
    list: [
      'Local game data stored on your device (localStorage): a randomly generated player identifier, optional display name (default: "Racer"), emoji avatar, generated friend code, virtual coins, XP, level, race statistics, unlocked cars and maps, car customizations, achievements, daily rewards/missions, claimed reward IDs, rewarded-ad daily counter, and game settings.',
      'Online multiplayer data (only if you use Friends & Multiplayer): player identifier, display name, avatar, selected car ID, temporary room code, ready state, and live race telemetry (position, speed, progress, finish time). Rooms and player sessions are kept in server memory only.',
      'Network & hosting data: connecting to our Render-hosted multiplayer server transmits standard connection metadata such as your IP address, Socket.IO connection ID, transport type, and request origin header.',
      'Basic device hints used locally in the browser/WebView to pick default graphics quality: user agent (mobile detection) and approximate device memory.',
      'Third-party advertising SDK data (when ads are active): Google AdMob and Google User Messaging Platform (UMP) may process advertising identifiers, IP address, device information, ad interaction events, diagnostic data, and consent status according to Google policies.',
      'Support emails: if you voluntarily email us, we receive your email address and the message you choose to send. Bug report device details are included only when you opt in.',
    ],
  },
  {
    heading: '3. Cookies, Analytics & Tracking',
    body: 'Nitro Rush 3D does not include its own analytics SDKs (such as Firebase Analytics or Google Analytics) and does not use website cookies. However, third-party advertising SDKs (Google AdMob / UMP) may use platform identifiers or similar technologies subject to consent and applicable law.',
  },
  {
    heading: '4. Purpose of Data Processing',
    list: [
      'Save and restore your game progress, coins, vehicles, maps, and preferences locally.',
      'Operate real-time two-player private online drag racing rooms.',
      'Adjust graphics quality smoothly for Android devices.',
      'Offer voluntary rewarded video advertisements (500 in-game coins per valid completion, capped at 8 per day).',
      'Collect and respect user privacy/consent preferences via Google UMP.',
      'Respond to voluntary player support, bug report, and data deletion emails.',
    ],
  },
  {
    heading: '5. Google AdMob & Consent (UMP)',
    body: `Nitro Rush 3D uses @capacitor-community/admob for voluntary rewarded advertisements only (no banner or interstitial ads). Currently, development test ads are active and live production advertisements remain disabled. On Android, the underlying Google Mobile Ads SDK merges AD_ID/ad-services permissions and a pre-init provider (MobileAdsInitProvider); we set DELAY_APP_MEASUREMENT_INIT=true and do not initialize AdMob or call UMP consent for Under 13, 13–17, or unknown/skipped age groups. For eligible adults, ad requests occur only when Google UMP consent permits. You can revisit your consent choices inside Settings → Support & Legal → Privacy Options. Learn more from Google: ${LEGAL_CONFIG.externalReferences.googlePrivacy} | ${LEGAL_CONFIG.externalReferences.googleAdsTech} | ${LEGAL_CONFIG.externalReferences.googleAdMob}.`,
  },
  {
    heading: '6. Multiplayer & Render Hosting',
    body: `Online multiplayer rooms run on a Node.js/Socket.IO server hosted by Render (${LEGAL_CONFIG.externalReferences.renderPrivacy}). We do not store multiplayer profiles in a persistent server database. Inactive lobby rooms expire automatically (default 10 minutes), and disconnected players are cleared after a brief reconnect window (default 15 seconds). Render may process server access logs and IP addresses under its own retention policies.`,
  },
  {
    heading: '7. Children’s Privacy',
    body: 'Nitro Rush 3D is intended for all ages, including children. We display a neutral first-launch age-group selector (Under 13, 13–17, 18 or older, or Skip for now) and store only the minimal age category locally on your device — never a birth date or birth year. Advertising initialization, UMP requests, and rewarded ads are disabled for Under 13, 13–17, and unknown/skipped age groups while keeping all ordinary gameplay, races, missions, and daily coin rewards available. We also filter obvious emails, phone numbers, links, and offensive words from multiplayer nicknames on the client and provide private 2-player rooms only (no public chat or voice). Live production ads remain disabled until all applicable compliance checks are finalized.',
  },
  {
    heading: '8. Data Sharing & Security',
    body: 'We do not sell your personal information. Information is shared only as needed to provide multiplayer (display name, avatar, car, and race telemetry shown to your room opponent), voluntary ads (Google AdMob/UMP), hosting (Render), or when required by law. We use HTTPS/WSS encrypted transport for multiplayer and do not store account passwords or payment details. No online system can guarantee 100% security.',
  },
  {
    heading: '9. Retention, Rights & Data Deletion',
    body: `Local game progress stays on your device until you reset it (Settings → Support & Legal → Request Data Deletion → Reset Local Game Progress) or uninstall the app. Temporary multiplayer room data is held only in memory while active. Support emails are retained only as long as reasonably needed to handle your request. Third-party providers (Google and Render) retain data under their own policies. Depending on your location, you may have rights to access, correct, delete, or restrict processing of your personal data. Email ${LEGAL_CONFIG.supportEmail} with subject "Nitro Rush 3D — Data Deletion Request".`,
  },
  {
    heading: '10. Changes & Contact',
    body: `We may update this Privacy Policy as features or legal requirements change. Updates will be reflected by a revised Effective Date. Questions or privacy requests: ${LEGAL_CONFIG.developerName} — ${LEGAL_CONFIG.supportEmail}.`,
  },
];

export const TERMS_CONDITIONS_SECTIONS = [
  {
    heading: '1. Acceptance of Terms',
    body: `By downloading, installing, or playing ${LEGAL_CONFIG.gameName} (developed by ${LEGAL_CONFIG.developerName}), you agree to these Terms & Conditions. If you do not agree, please stop using the game. Effective Date: ${LEGAL_CONFIG.effectiveDate}.`,
  },
  {
    heading: '2. Permitted Use & Age Requirements',
    body: 'Nitro Rush 3D is granted for personal, non-commercial entertainment on compatible Android devices. The game is intended for all ages; players under the applicable age of majority should review these terms with a parent or legal guardian.',
  },
  {
    heading: '3. Player Conduct & Multiplayer Rules',
    list: [
      'Choose respectful display names without offensive content, impersonation, or personal contact details.',
      'Do not cheat, hack, tamper with local saves, automate rewarded ads, send abusive network payloads, or exploit bugs in single-player or online multiplayer.',
      'Do not disrupt rooms, harass other players, or attempt to reverse-engineer or attack our multiplayer server.',
    ],
  },
  {
    heading: '4. Virtual Coins, Items & Customizations',
    body: 'In-game coins, unlockable cars, maps, upgrades, and customizations are virtual items with no real-world monetary value. They cannot be exchanged for real money, transferred outside the game, or redeemed for prizes. Nitro Rush 3D currently offers no real-money in-app purchases, so no refund policy applies.',
  },
  {
    heading: '5. Voluntary Rewarded Advertisements',
    body: 'Players may voluntarily choose to watch rewarded video advertisements (when available) to earn 500 virtual coins per completed view, up to 8 rewarded ads per day (maximum 4,000 coins daily), with a 15-second cooldown. Coins are awarded only after the official ad SDK confirms completion. Closing early, failing to load, or going offline earns no coins.',
  },
  {
    heading: '6. Availability, Updates & Third-Party Services',
    body: 'Single-player modes are designed to work offline, while online multiplayer and ads require internet access and rely on third-party providers (Render hosting and Google AdMob/UMP). We may update, rebalance, modify, or discontinue features or multiplayer availability at any time without prior notice.',
  },
  {
    heading: '7. Intellectual Property',
    body: `The game’s code, interface, 19 original fictional vehicles, procedural 3D environments, and audio synthesis belong to ${LEGAL_CONFIG.developerName} or its licensors. All third-party open-source libraries (such as Three.js and Capacitor) remain under their respective licenses (e.g., MIT). ${LEGAL_CONFIG.developerName} does not use unlicensed automotive manufacturer logos or claim affiliation with any third-party automotive brand.`,
  },
  {
    heading: '8. Disclaimer & Limitation of Liability',
    body: 'To the fullest extent permitted by applicable law, Nitro Rush 3D is provided "as is" and "as available" without warranties of uninterrupted operation or error-free performance. We are not liable for indirect or consequential damages, loss of locally stored progress caused by device failure/uninstallation, or third-party service outages. Nothing in these terms limits any mandatory consumer rights you have under applicable law.',
  },
  {
    heading: '9. Changes & Contact',
    body: `We may revise these Terms & Conditions from time to time. Continued use after an update indicates acceptance of the revised terms. Contact us at ${LEGAL_CONFIG.supportEmail}.`,
  },
];
