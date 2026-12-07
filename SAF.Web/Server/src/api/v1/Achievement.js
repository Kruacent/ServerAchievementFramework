import express from 'express';
import { pool } from '../../config/database.js';
import { clampLimit } from '../../utils/query.js';
import {
    ACHIEVEMENT_COLUMNS,
    IS_VISIBLE,
    JOIN_UNLOCKS_OF_ACHIEVEMENT,
    PERCENT_OF_PLAYERS,
    PLAYER_ID,
    UNLOCKS,
    parsePlayerId,
} from '../../utils/sql.js';
import { withSteamProfiles } from '../../utils/steam.js';
import { readSessionFromAuthorization } from '../../utils/session.js';

const router = express.Router();

const ACHIEVEMENT_WITH_STATS = `
    SELECT
        ${ACHIEVEMENT_COLUMNS},
        COUNT(u.aPlayer) AS players_count,
        ${PERCENT_OF_PLAYERS} AS percent_completed
    FROM Achievements a
    ${JOIN_UNLOCKS_OF_ACHIEVEMENT}
`;

router.get('/all', async (req, res) => {
    const [rows] = await pool.query(`
        ${ACHIEVEMENT_WITH_STATS}
        WHERE ${IS_VISIBLE}
        GROUP BY a.achId, a.achPlugin
        ORDER BY a.achPlugin ASC, a.achDisplayName ASC
    `);
    res.json(rows);
});

// Latest unlocks, all players combined. Hidden achievements stay anonymous.
router.get('/recent', async (req, res) => {
    const limit = clampLimit(req.query.limit, 20, 50);
    const [rows] = await pool.query(`
        SELECT
            ${PLAYER_ID} AS userID, u.hidden, u.obtained_at,
            CASE WHEN u.hidden = 1 THEN NULL ELSE u.achPlugin END AS plugin,
            CASE WHEN u.hidden = 1 THEN NULL ELSE u.achId END AS achievement_id,
            CASE WHEN u.hidden = 1 THEN '[REDACTED]' ELSE u.achDisplayName END AS achName
        FROM ${UNLOCKS} u
        JOIN Players p ON p.userID = u.aPlayer AND p.authType = u.aPlayerAuth
        ORDER BY u.obtained_at DESC
        LIMIT ?
    `, [limit]);
    res.json(await withSteamProfiles(rows));
});

// Visible achievements unlocked by one player.
router.get('/player/:userID', async (req, res) => {
    const player = parsePlayerId(req.params.userID);
    if (!player) return res.json([]);
    const [rows] = await pool.query(`
        SELECT
            u.achPlugin AS plugin, u.achId AS achievement_id,
            u.achDisplayName AS achName, u.achDescription AS description,
            u.hidden, u.obtained_at
        FROM ${UNLOCKS} u
        WHERE u.aPlayer = ? AND u.aPlayerAuth = ? AND u.hidden = 0
        ORDER BY u.obtained_at DESC
    `, [player.userID, player.authType]);
    res.json(rows);
});

router.get('/hidden/:plugin/:achievementId', async (req, res) => {
    const viewer = readSessionFromAuthorization(req.headers.authorization);
    if (!viewer) return res.status(401).json({ error: 'Authentication required' });

    const key = [req.params.achievementId, req.params.plugin];
    const [achievements] = await pool.query(`
        SELECT
            a.achPlugin AS plugin, a.achId AS achievement_id,
            a.achDisplayName AS achName, a.achDescription AS description,
            a.achPlugin AS category, 1 AS hidden,
            COUNT(u.aPlayer) AS players_count,
            ${PERCENT_OF_PLAYERS} AS percent_completed
        FROM Achievements a
        ${JOIN_UNLOCKS_OF_ACHIEVEMENT}
        WHERE a.achId = ? AND a.achPlugin = ? AND COALESCE(a.hidden, 0) = 1
        GROUP BY a.achId, a.achPlugin
    `, key);
    if (achievements.length === 0) {
        return res.status(404).json({ error: 'Achievement not found' });
    }

    const [owned] = await pool.query(`
        SELECT 1
        FROM PlayersAchievement pa
        JOIN Achievements a
            ON a.achId = pa.AchievementId AND a.achPlugin = pa.aAchievementPlugin
        WHERE pa.aPlayer = ? AND pa.aPlayerAuth = 'Steam'
            AND a.achId = ? AND a.achPlugin = ?
            AND COALESCE(a.hidden, 0) = 1
            AND pa.progress >= a.target
        LIMIT 1
    `, [viewer.steamId, ...key]);
    if (owned.length === 0) {
        return res.status(404).json({ error: 'Achievement not found' });
    }

    const [players] = await pool.query(`
        SELECT ${PLAYER_ID} AS userID, u.obtained_at
        FROM ${UNLOCKS} u
        JOIN Players p ON p.userID = u.aPlayer AND p.authType = u.aPlayerAuth
        WHERE u.achId = ? AND u.achPlugin = ? AND u.hidden = 1
        ORDER BY u.obtained_at DESC
    `, key);

    res.json({
        ...achievements[0],
        players: await withSteamProfiles(players),
    });
});

// Must stay last: it would otherwise swallow /player/...
router.get('/:plugin/:achievementId', async (req, res) => {
    const key = [req.params.achievementId, req.params.plugin];
    const [rows] = await pool.query(`
        ${ACHIEVEMENT_WITH_STATS}
        WHERE a.achId = ? AND a.achPlugin = ? AND ${IS_VISIBLE}
        GROUP BY a.achId, a.achPlugin
    `, key);

    if (rows.length === 0) return res.status(404).json({ error: 'Achievement not found' });

    const [players] = await pool.query(`
        SELECT ${PLAYER_ID} AS userID, u.obtained_at
        FROM ${UNLOCKS} u
        JOIN Players p ON p.userID = u.aPlayer AND p.authType = u.aPlayerAuth
        WHERE u.achId = ? AND u.achPlugin = ?
        ORDER BY u.obtained_at DESC
    `, key);

    res.json({ ...rows[0], players: await withSteamProfiles(players) });
});

export default router;
