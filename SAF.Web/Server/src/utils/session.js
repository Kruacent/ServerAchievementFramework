import { createHmac, timingSafeEqual } from 'node:crypto';

const STEAM_ID_PATTERN = /^\d{17}$/;
const TOKEN_PART_PATTERN = /^[A-Za-z0-9_-]+$/;

function getAuthSecret() {
    const secret = process.env.AUTH_SECRET;
    if (!secret || Buffer.byteLength(secret) < 32) {
        throw new Error('AUTH_SECRET must contain at least 32 bytes.');
    }
    return Buffer.from(secret);
}

export function readSessionFromAuthorization(authorization) {
    const match = /^Bearer ([A-Za-z0-9._-]+)$/.exec(authorization ?? '');
    if (!match) return null;

    const [payload, signature, extra] = match[1].split('.');
    if (
        !payload ||
        !signature ||
        extra !== undefined ||
        !TOKEN_PART_PATTERN.test(payload) ||
        !TOKEN_PART_PATTERN.test(signature)
    ) {
        return null;
    }

    const expected = createHmac('sha256', getAuthSecret()).update(payload).digest();
    const received = Buffer.from(signature, 'base64url');
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
        return null;
    }

    let session;
    try {
        session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    } catch (error) {
        if (error instanceof SyntaxError) return null;
        throw error;
    }

    if (
        !session ||
        typeof session !== 'object' ||
        !('steamId' in session) ||
        !('expiresAt' in session) ||
        typeof session.steamId !== 'string' ||
        !STEAM_ID_PATTERN.test(session.steamId) ||
        typeof session.expiresAt !== 'number' ||
        session.expiresAt <= Math.floor(Date.now() / 1000)
    ) {
        return null;
    }

    return { steamId: session.steamId };
}
