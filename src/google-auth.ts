import crypto from 'node:crypto';
import Database from 'better-sqlite3';
import { OAuth2Client, CodeChallengeMethod, TokenPayload } from 'google-auth-library';
import { createProfile, getUserByName } from './auth';

const ISSUER = 'https://accounts.google.com';
const MAX_PENDING = 10000;
export const GOOGLE_FLOW_AGE = 10 * 60 * 1000;
export const GOOGLE_COOKIE = '__Host-hermes_google';
const random = () => crypto.randomBytes(32).toString('base64url');
const digest = (value: string) => crypto.createHash('sha256').update(value).digest('hex');
const safeToken = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);

export interface GoogleConfig { clientId: string; clientSecret: string; origin: string; redirectUri: string }
export function googleConfig(env: NodeJS.ProcessEnv): GoogleConfig | null {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret || !env.PUBLIC_BASE_URL) return null;
  try {
    const url = new URL(env.PUBLIC_BASE_URL);
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null;
    return { clientId, clientSecret, origin: url.origin, redirectUri: `${url.origin}/api/auth/google/callback` };
  } catch { return null; }
}

interface GoogleIdentity { subject: string; name: string }
interface Pending { browserHash: string; nonce: string; verifier: string; expires: number }

/** The SDK verifies Google's signature and claims; check the transaction-specific nonce and exact claims too. */
export function verifiedIdentity(payload: TokenPayload | undefined, cfg: GoogleConfig, nonce: string, now = Date.now()): GoogleIdentity {
  if (!payload || ![ISSUER, 'accounts.google.com'].includes(payload.iss) || payload.aud !== cfg.clientId ||
      (payload.azp && payload.azp !== cfg.clientId) || !Number.isFinite(payload.exp) || payload.exp * 1000 <= now ||
      payload.nonce !== nonce || typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 255) {
    throw new Error('Invalid Google identity');
  }
  return { subject: payload.sub, name: typeof payload.name === 'string' ? payload.name : 'Google' };
}

export class GoogleAuth {
  private pending = new Map<string, Pending>();
  constructor(readonly config: GoogleConfig, private readonly client = new OAuth2Client(config.clientId, config.clientSecret, config.redirectUri)) {}

  async begin(): Promise<{ url: string; browser: string }> {
    const now = Date.now();
    const { codeVerifier, codeChallenge } = await this.client.generateCodeVerifierAsync();
    if (!codeChallenge) throw new Error('Missing PKCE challenge');
    for (const [k, p] of this.pending) if (p.expires <= now) this.pending.delete(k);
    if (this.pending.size >= MAX_PENDING) throw new Error('Too many pending requests');
    const state = random(), browser = random(), nonce = random();
    const url = new URL(this.client.generateAuthUrl({
      scope: ['openid', 'profile'], access_type: 'online', prompt: 'select_account', state,
      code_challenge_method: CodeChallengeMethod.S256, code_challenge: codeChallenge,
    }));
    url.searchParams.set('nonce', nonce);
    this.pending.set(digest(state), { browserHash: digest(browser), nonce, verifier: codeVerifier, expires: now + GOOGLE_FLOW_AGE });
    return { url: url.toString(), browser };
  }

  async finish(state: unknown, browser: unknown, code: unknown): Promise<GoogleIdentity> {
    if (!safeToken(state) || !safeToken(browser)) throw new Error('Invalid login state');
    const key = digest(state);
    const txn = this.pending.get(key);
    if (!txn || txn.browserHash !== digest(browser)) throw new Error('Invalid login state');
    // Consume before performing any asynchronous exchange, including when consent was denied.
    this.pending.delete(key);
    if (txn.expires <= Date.now() || typeof code !== 'string' || !code || code.length > 4096) throw new Error('Invalid login state');
    const { tokens } = await this.client.getToken({ code, codeVerifier: txn.verifier, redirect_uri: this.config.redirectUri });
    if (!tokens.id_token) throw new Error('Missing Google ID token');
    const ticket = await this.client.verifyIdToken({ idToken: tokens.id_token, audience: this.config.clientId });
    return verifiedIdentity(ticket.getPayload(), this.config, txn.nonce);
  }
}

/** Only Google's stable subject maps accounts; a display name is never proof of ownership. */
export function googleUser(db: Database.Database, identity: GoogleIdentity): string {
  return db.transaction(() => {
    const row = db.prepare('SELECT user_id FROM oidc_identities WHERE issuer = ? AND subject = ?').get(ISSUER, identity.subject) as { user_id: string } | undefined;
    if (row) return row.user_id;
    const base = identity.name.normalize('NFKD').replace(/[^a-zA-Z0-9]/g, '').slice(0, 10) || 'Google';
    let name: string;
    do { name = `${base}_${crypto.randomBytes(4).toString('hex')}`; } while (getUserByName(db, name));
    const user = createProfile(db, name, null);
    db.prepare('INSERT INTO oidc_identities (issuer, subject, user_id) VALUES (?, ?, ?)').run(ISSUER, identity.subject, user.id);
    return user.id;
  }).immediate();
}
