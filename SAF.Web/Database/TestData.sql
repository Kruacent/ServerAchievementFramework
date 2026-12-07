INSERT INTO Players (userID, authType) VALUES
    ('test-ada', 'Northwood'),
    ('test-ben', 'Northwood'),
    ('test-camille', 'Northwood'),
    ('76561199116619876','Steam');
INSERT INTO Achievements (
    achId, achPlugin, achDisplayName, achDescription, hidden, target
) VALUES
    ('first_win', 'TestPlugin', 'First Victory', 'Unlock your first test achievement.', 0, 1),
    ('streak', 'TestPlugin', 'Test Streak', 'Reach 3 wins to complete this achievement.', 0, 3),
    ('hidden_test', 'TestPlugin', 'Hidden Test', 'A hidden achievement for testing.', 1, 1),
    ('marathon', 'DemoPlugin', 'Marathon', 'Complete 5 rounds.', 0, 5),
    ('team_player', 'TestPlugin', 'Team Player', 'Complete 10 rounds with your team.', 0, 10),
    ('night_owl', 'DemoPlugin', 'Night Owl', 'Complete 3 rounds at night.', 0, 3),
    ('speedrun', 'DemoPlugin', 'Speedrun', 'Complete a round in under 5 minutes.', 0, 1),
    ('check', 'TestPlugin', 'check', 'check', 1, 1);

INSERT INTO PlayersAchievement (
    aPlayer, aPlayerAuth, AchievementId, aAchievementPlugin, progress, obtained_at
) VALUES
    ('test-ada', 'Northwood', 'first_win', 'TestPlugin', 1, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
    ('test-ada', 'Northwood', 'streak', 'TestPlugin', 2, NOW()),
    ('test-ada', 'Northwood', 'marathon', 'DemoPlugin', 3, NOW()),
    ('76561199116619876', 'Steam', 'first_win', 'TestPlugin', 1, DATE_SUB(NOW(), INTERVAL 7 DAY)),
    ('76561199116619876', 'Steam', 'streak', 'TestPlugin', 3, DATE_SUB(NOW(), INTERVAL 2 DAY)),
    ('76561199116619876', 'Steam', 'hidden_test', 'TestPlugin', 1, DATE_SUB(NOW(), INTERVAL 4 DAY)),
    ('76561199116619876', 'Steam', 'marathon', 'DemoPlugin', 4, NOW()),
    ('76561199116619876', 'Steam', 'team_player', 'TestPlugin', 7, NOW()),
    ('76561199116619876', 'Steam', 'night_owl', 'DemoPlugin', 3, DATE_SUB(NOW(), INTERVAL 1 DAY)),
    ('76561199116619876', 'Steam', 'speedrun', 'DemoPlugin', 1, DATE_SUB(NOW(), INTERVAL 3 DAY)),
    ('test-ben', 'Northwood', 'first_win', 'TestPlugin', 1, DATE_SUB(NOW(), INTERVAL 1 DAY)),
    ('test-ben', 'Northwood', 'streak', 'TestPlugin', 3, DATE_SUB(NOW(), INTERVAL 5 HOUR)),
    ('test-ben', 'Northwood', 'hidden_test', 'TestPlugin', 1, DATE_SUB(NOW(), INTERVAL 4 HOUR)),
    ('test-ben', 'Northwood', 'marathon', 'DemoPlugin', 5, DATE_SUB(NOW(), INTERVAL 3 HOUR)),
    ('test-ben', 'Northwood', 'check', 'TestPlugin', 1, DATE_SUB(NOW(), INTERVAL 1 HOUR));
