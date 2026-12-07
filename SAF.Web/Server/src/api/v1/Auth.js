import express from 'express';
import { pool } from '../../config/database.js';

const router = express.Router();

router.get('/steam/:steamId/registered', async (req, res) => {
    const { steamId } = req.params;
    if (!/^\d{17}$/.test(steamId)) {
        return res.status(400).json({ error: 'Invalid Steam ID' });
    }

    const [rows] = await pool.query(
        'SELECT 1 FROM Players WHERE userID = ? AND authType = ? LIMIT 1',
        [steamId, 'Steam'],
    );
    res.json({ registered: rows.length > 0 });
});

export default router;
