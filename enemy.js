// NINJA SHADOW - ENEMY SYSTEM (CONTRA STYLE)
// Grunt, Shuriken, Fast, and Tank types

var enemies = [];
var levelStarted = false; // Guard: ngan levelComplete chay truoc khi enemies spawn


const ENEMY_TYPES = {
    grunt: { hp: 30, speed: 1.5, color: '#b71c1c', w: 32, h: 40, dmg: 10, range: 40 },
    shuriken: { hp: 20, speed: 1.0, color: '#1a237e', w: 32, h: 40, dmg: 5, range: 400 },
    fast: { hp: 15, speed: 3.5, color: '#00c853', w: 24, h: 32, dmg: 8, range: 30 },
    tank: { hp: 100, speed: 0.6, color: '#455a64', w: 48, h: 56, dmg: 20, range: 50 }
};

function spawnEnemyWave() {
    const cfg = getCurrentLevelConfig();
    const lw = cfg.width;
    const count = cfg.enemyCount;
    const rates = cfg.spawnRates;

    // Filter out safe starting zone (first 800px)
    const spawnPlatforms = platforms.filter(p => p.x > 800);

    for (let i = 0; i < count; i++) {
        // Decide type based on rates
        const r = Math.random();
        let type = 'grunt';
        let cumulative = 0;
        for (const [t, rate] of Object.entries(rates)) {
            cumulative += rate;
            if (r <= cumulative) { type = t; break; }
        }

        const data = ENEMY_TYPES[type];
        const hpScale = 1 + (currentLevel * 0.2);

        // Find a valid platform to spawn on
        let spawnP = spawnPlatforms[Math.floor(Math.random() * spawnPlatforms.length)];
        if (!spawnP) spawnP = platforms[0]; // Fallback

        // Find a safe X on the platform (not right on top of a trap OR another enemy)
        let spawnX = spawnP.x + Math.random() * (spawnP.w - data.w);
        let attempts = 0;
        while (attempts < 10) {
            let tooClose = false;
            // Trap check
            for (const t of traps) {
                if (Math.abs(spawnX - t.x) < 70) {
                    tooClose = true;
                    break;
                }
            }
            if (!tooClose) {
                // Other enemy check
                for (const e of enemies) {
                    if (Math.abs(spawnX - e.x) < 50 && Math.abs((spawnP.y - data.h) - e.y) < 50) {
                        tooClose = true;
                        break;
                    }
                }
            }
            if (!tooClose) break;
            spawnX = spawnP.x + Math.random() * (spawnP.w - data.w);
            attempts++;
        }

        enemies.push({
            x: spawnX,
            y: spawnP.y - data.h,
            w: data.w, h: data.h,
            vx: (Math.random() < 0.5 ? 1 : -1) * data.speed,
            hp: data.hp * hpScale,
            maxHp: data.hp * hpScale,
            type: type,
            color: data.color,
            shootTimer: 100 + Math.random() * 100,
            flash: 0,
            onGround: true,
            originX: 0,
            patrolRange: Math.min(spawnP.w / 2, 150) // Patrol within platform limits
        });
        enemies[enemies.length - 1].originX = enemies[enemies.length - 1].x;
    }

    // Spawn Flying Enemies
    if (currentLevel >= 2) {
        let flyingCount = 2 + currentLevel;
        for (let i = 0; i < flyingCount; i++) {
            let type = (currentLevel >= 3 && Math.random() < 0.4) ? 2 : 1;
            flyingEnemies.push(new FlyingEnemy(800 + Math.random() * (lw - 1000), 80 + Math.random() * 180, type));
        }
    }

    // Spawn MiniBosses on platforms near the end
    if (currentLevel >= 2 && currentLevel <= 4) {
        let mbCount = currentLevel - 1;
        const endPlatforms = platforms.filter(p => p.x > lw - 2000 && p.type === 'ground');
        for (let i = 0; i < mbCount; i++) {
            const p = endPlatforms[i % endPlatforms.length] || platforms[platforms.length - 1];
            miniBosses.push(new MiniBoss(p.x + p.w / 2 + (i * 100), p.y - 72));
        }
    }

    // Spawn Boss (Level 5)
    if (currentLevel === 5) {
        const p = platforms[platforms.length - 1]; // Last platform
        boss = new Boss(p.x + p.w / 2, p.y - 140);
        bossDefeated = false;
    }
}

function clearAllEnemies() { enemies = []; levelStarted = false; }

function updateEnemies() {
    // 1. Safety Cleanup: Remove any enemies that might have hp <= 0 but weren't spliced
    for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.hp <= 0) {
            enemies.splice(i, 1);
            continue;
        }

        if (e.flash > 0) e.flash--;

        // AI Logic
        const dist = Math.abs(player.x - e.x);
        const yDist = Math.abs(player.y - e.y);
        const isBoss = (e.type === 'tank' && currentLevel === 5); // Tank ở level 5 coi như mini-boss

        // 1. Kiểm tra vực thẳm (Edge Detection) - Chỉ áp dụng cho quái thường
        let platformAhead = false;
        const checkX = e.x + (e.vx > 0 ? e.w : -e.w);
        for (const p of platforms) {
            if (e.x + e.w > p.x && e.x < p.x + p.w) { // Use e.x instead of checkX for current platform check
                if (e.y + e.h >= p.y - 10 && e.y + e.h <= p.y + 30) {
                    // Check if there is platform ahead in the direction of movement
                    for (const p2 of platforms) {
                        if (checkX + e.w > p2.x && checkX < p2.x + p2.w) {
                            if (e.y + e.h >= p2.y - 10 && e.y + e.h <= p2.y + 30) {
                                platformAhead = true;
                                break;
                            }
                        }
                    }
                    break;
                }
            }
        }

        if (dist < 400 && yDist < 150) {
            // Player ở gần => Đuổi theo hoặc tấn công
            if (dist < ENEMY_TYPES[e.type].range) {
                if (e.type === 'shuriken') {
                    e.vx = 0;
                    e.shootTimer--;
                    if (e.shootTimer <= 0) {
                        spawnEnemyBullet(e.x + e.w / 2, e.y + 10, player.x, player.y);
                        e.shootTimer = 120;
                    }
                } else {
                    e.vx = player.x > e.x ? 2.5 : -2.5;
                }
            } else {
                // Đuổi theo nhưng dừng lại nếu gặp vực
                const chaseDir = player.x > e.x ? 1 : -1;
                if (platformAhead || isBoss) {
                    e.vx = chaseDir * ENEMY_TYPES[e.type].speed;
                } else {
                    e.vx = 0; // Dừng lại ở mép hố
                }
            }
        } else {
            // Chế độ tuần tra (Patrol) trong phạm vi 3 ô
            const limitLeft = e.originX - e.patrolRange;
            const limitRight = e.originX + e.patrolRange;

            if (e.x <= limitLeft) e.vx = ENEMY_TYPES[e.type].speed;
            if (e.x >= limitRight) e.vx = -ENEMY_TYPES[e.type].speed;

            // Quay đầu nếu gặp vực khi đang tuần tra
            if (!platformAhead && !isBoss) e.vx *= -1;
        }

        e.x += e.vx;

        // Basic platform constraints for enemies
        let onPlatform = false;
        if (e.y < GROUND_Y - e.h) {
            for (const p of platforms) {
                if (e.x + e.w > p.x && e.x < p.x + p.w) {
                    if (e.y + e.h >= p.y && e.y + e.h <= p.y + 10) {
                        e.y = p.y - e.h;
                        onPlatform = true;
                        break;
                    }
                }
            }
            if (!onPlatform) { e.y += 5; if (e.y > GROUND_Y - e.h) e.y = GROUND_Y - e.h; }
        }

        // Damage player on collision
        if (rectCollide(player, e)) {
            playerHit(ENEMY_TYPES[e.type].dmg);
        }
    }

    // Check if level clear
    if (gameState === 'playing' && levelStarted) {
        // Kiểm tra xem có còn quái nào sống không (check cả length và hp)
        const hasEnemies = enemies.some(e => e.hp > 0);
        const hasFlying = (typeof flyingEnemies !== 'undefined') && flyingEnemies.some(e => e.hp > 0 && e.active);
        const hasMiniBosses = (typeof miniBosses !== 'undefined') && miniBosses.some(m => m.hp > 0 && m.active);

        let isClear = false;
        if (currentLevel === 5) {
            // Level 5: Cần diệt Boss chính và quái phụ
            const bossIsGone = bossDefeated || (boss && boss.hp <= 0) || !boss;
            isClear = !hasEnemies && !hasFlying && bossIsGone;
        } else {
            // Level 1-4: Cần diệt hết quái thường, quái bay và MiniBoss
            isClear = !hasEnemies && !hasFlying && !hasMiniBosses;
        }

        if (isClear) {
            console.log("LEVEL CLEAR CONDITION MET! Stage:", currentLevel);
            levelStarted = false;
            levelComplete();
        }
    }
}




function drawEnemies() {
    for (const e of enemies) {
        const ex = e.x - cameraX;
        if (ex < -100 || ex > GAME_W + 100) continue;

        ctx.save();
        if (e.flash > 0) ctx.filter = 'brightness(5) saturate(0)';

        // Attempt Sprite Draw
        const drawn = drawSprite('enemies', e.type, Math.floor(Date.now() / 100) % 4, ex - 8, e.y - 8, e.vx < 0);

        if (!drawn) {
            const facingR = e.vx >= 0;
            const t = Date.now();

            if (e.type === 'grunt') {
                // Dark ninja warrior
                const bodyG = ctx.createLinearGradient(ex, e.y, ex, e.y + e.h);
                bodyG.addColorStop(0, '#4a0000');
                bodyG.addColorStop(1, '#1a0000');
                ctx.fillStyle = bodyG;
                ctx.fillRect(ex + 4, e.y + 12, e.w - 8, e.h - 12);
                // Head
                ctx.fillStyle = '#2c2c2c';
                ctx.fillRect(ex + 6, e.y, e.w - 12, 14);
                // Mask
                ctx.fillStyle = '#b71c1c';
                ctx.fillRect(ex + 8, e.y + 4, e.w - 16, 8);
                // Eyes
                ctx.fillStyle = '#ff1744';
                const eyeX = facingR ? ex + e.w - 12 : ex + 6;
                ctx.fillRect(eyeX, e.y + 5, 5, 3);
                ctx.fillStyle = '#fff';
                ctx.fillRect(eyeX + 1, e.y + 6, 2, 1);
                // Sword
                ctx.fillStyle = '#cfd8dc';
                const swordX = facingR ? ex + e.w - 2 : ex - 12;
                ctx.fillRect(swordX, e.y + 10, 14, 3);
                ctx.fillStyle = '#8d6e63';
                ctx.fillRect(swordX + (facingR ? 0 : 11), e.y + 8, 3, 7);
            } else if (e.type === 'shuriken') {
                // Hooded assassin
                ctx.fillStyle = '#1a237e';
                ctx.fillRect(ex + 4, e.y + 14, e.w - 8, e.h - 14);
                // Hood
                ctx.fillStyle = '#0d1b4a';
                ctx.beginPath();
                ctx.moveTo(ex + e.w / 2, e.y - 4);
                ctx.lineTo(ex + 2, e.y + 14);
                ctx.lineTo(ex + e.w - 2, e.y + 14);
                ctx.fill();
                // Eyes glow
                const glow = 0.7 + Math.sin(t / 200) * 0.3;
                ctx.fillStyle = `rgba(0,229,255,${glow})`;
                ctx.fillRect(ex + 9, e.y + 6, 5, 3);
                ctx.fillRect(ex + e.w - 14, e.y + 6, 5, 3);
                // Shuriken in hand
                ctx.save();
                ctx.translate(facingR ? ex + e.w + 2 : ex - 2, e.y + 18);
                ctx.rotate(t / 200);
                ctx.fillStyle = '#90a4ae';
                ctx.fillRect(-4, -1, 8, 2);
                ctx.fillRect(-1, -4, 2, 8);
                ctx.restore();
            } else if (e.type === 'fast') {
                // Shadow runner
                ctx.fillStyle = '#1b5e20';
                ctx.fillRect(ex + 2, e.y + 8, e.w - 4, e.h - 8);
                // Head
                ctx.fillStyle = '#0a3d0a';
                ctx.fillRect(ex + 4, e.y, e.w - 8, 10);
                // Scarf
                ctx.fillStyle = '#00c853';
                ctx.fillRect(facingR ? ex - 8 : ex + e.w, e.y + 4, 10, 4);
                ctx.fillRect(facingR ? ex - 12 : ex + e.w + 4, e.y + 6, 6, 3);
                // Speed trail
                ctx.fillStyle = `rgba(0,200,83,${0.3 + Math.sin(t / 80) * 0.2})`;
                const trailX = facingR ? ex - 15 : ex + e.w;
                for (let tr = 0; tr < 3; tr++) {
                    ctx.fillRect(trailX + (facingR ? -tr * 6 : tr * 6), e.y + 8 + tr * 8, 8, 3);
                }
                // Eyes
                ctx.fillStyle = '#69f0ae';
                ctx.fillRect(facingR ? ex + e.w - 8 : ex + 4, e.y + 3, 4, 2);
            } else if (e.type === 'tank') {
                // Armored ronin
                const bodyG = ctx.createLinearGradient(ex, e.y, ex, e.y + e.h);
                bodyG.addColorStop(0, '#37474f');
                bodyG.addColorStop(1, '#1c2833');
                ctx.fillStyle = bodyG;
                ctx.fillRect(ex + 4, e.y + 16, e.w - 8, e.h - 16);
                // Heavy helmet
                ctx.fillStyle = '#455a64';
                ctx.fillRect(ex, e.y, e.w, 18);
                ctx.fillStyle = '#263238';
                ctx.fillRect(ex + 2, e.y + 2, e.w - 4, 4);
                // Visor
                ctx.fillStyle = '#000';
                ctx.fillRect(ex + 6, e.y + 8, e.w - 12, 6);
                ctx.fillStyle = '#ff1744';
                ctx.fillRect(ex + 10, e.y + 9, 6, 4);
                ctx.fillRect(ex + e.w - 16, e.y + 9, 6, 4);
                // Shoulder armor
                ctx.fillStyle = '#546e7a';
                ctx.fillRect(ex - 4, e.y + 16, 12, 14);
                ctx.fillRect(ex + e.w - 8, e.y + 16, 12, 14);
                ctx.fillStyle = '#ffab00';
                ctx.fillRect(ex - 2, e.y + 18, 8, 2);
                ctx.fillRect(ex + e.w - 6, e.y + 18, 8, 2);
            }
        }

        // HP Bar for enemies
        if (e.hp < e.maxHp) {
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(ex, e.y - 12, e.w, 5);
            const hpGrad = ctx.createLinearGradient(ex, 0, ex + e.w, 0);
            hpGrad.addColorStop(0, '#ff1744');
            hpGrad.addColorStop(1, '#ff6e40');
            ctx.fillStyle = hpGrad;
            ctx.fillRect(ex + 1, e.y - 11, (e.hp / e.maxHp) * (e.w - 2), 3);
        }

        ctx.restore();
    }
}

console.log('Test');

// added log
