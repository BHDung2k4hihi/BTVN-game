// NINJA SHADOW - PROJECTILES (SHURIKENS)

let enemyBullets = [];

function spawnEnemyBullet(x, y, tx, ty) {
    const dx = tx - x, dy = ty - y;
    const dist = Math.sqrt(dx*dx + dy*dy) || 1;
    enemyBullets.push({
        x, y, w: 10, h: 10,
        vx: (dx/dist) * 4, vy: (dy/dist) * 4,
        rotation: 0
    });
}

function clearAllBullets() { enemyBullets = []; }

function updateBullets() {
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const b = enemyBullets[i];
        b.x += b.vx; b.y += b.vy;
        b.rotation += 0.2;
        if (rectCollide(player, b)) {
            playerHit(5);
            enemyBullets.splice(i, 1);
        }
        // Remove if off-screen
        if (b.x < cameraX - 100 || b.x > cameraX + GAME_W + 100) enemyBullets.splice(i, 1);
    }
}

function drawBullets() {
    for (const b of enemyBullets) {
        ctx.save();
        ctx.translate(b.x - cameraX + 5, b.y + 5);
        ctx.rotate(b.rotation);
        ctx.fillStyle = '#999';
        ctx.fillRect(-5, -1, 10, 2);
        ctx.fillRect(-1, -5, 2, 10);
        ctx.restore();
    }
}

