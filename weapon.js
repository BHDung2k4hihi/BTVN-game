// ===== WEAPON.JS - Hệ thống Vũ khí =====
// Quản lý Gun Mode & Sword Mode
// Gun: bắn xa, damage thấp | Sword: đánh gần, damage cao

// ===== CẤU HÌNH VŨ KHÍ =====
const WEAPON_TYPES = {
    gun: {
        name: 'GUN',
        damage: 1,
        range: 'far',         // Bắn xa
        cooldown: 150,        // ms giữa 2 phát bắn
        color: '#00b0ff',
        icon: '🔫'
    },
    sword: {
        name: 'SWORD',
        damage: 3,            // Damage cao hơn súng
        range: 100,            // Hitbox cận chiến (px) - tăng từ 60 lên 100
        cooldown: 300,        // ms giữa 2 lần chém
        color: '#ff6d00',
        icon: '⚔️'
    }
};

// ===== TRẠNG THÁI VŨ KHÍ =====
let currentWeapon = 'gun';       // 'gun' hoặc 'sword'
let swordUnlocked = false;       // Mở khóa kiếm chưa
let weaponSwitchAnim = 0;        // Timer animation chuyển vũ khí
let lastWeaponSwitch = 0;        // Thời gian chuyển vũ khí lần cuối

// ===== SWORD SLASH STATE =====
let swordSlashing = false;       // Đang chém kiếm
let slashTimer = 0;              // Timer animation chém
let slashFrame = 0;              // Frame animation
const SLASH_DURATION = 15;       // Tổng frame animation chém
const SLASH_HITBOX_ACTIVE = 8;   // Frame mà hitbox active (nửa đầu)
let slashHitEnemies = [];        // Danh sách enemy đã bị trúng trong lần chém này

// ===== ITEM DROP SYSTEM =====
let droppedItems = [];            // Mảng chứa item rơi trên map

// ===== DAMAGE BOOST SYSTEM =====
let damageBoostActive = false;    // Đang có buff damage?
let damageBoostTimer = 0;         // Timer đếm ngược (frames)
const DAMAGE_BOOST_DURATION = 600; // 10 giây (60fps * 10)
const DAMAGE_BOOST_MULTIPLIER = 3; // x3 damage

// ===== BOMB SYSTEM =====
const BOMB_RADIUS = 200;          // Bán kính nổ (px)
const BOMB_DAMAGE = 10;           // Sát thương bomb

// ===== HIỆU ỨNG =====
let swordUnlockEffect = 0;       // Timer hiệu ứng mở khóa kiếm
let weaponSwitchEffect = 0;      // Timer hiệu ứng đổi vũ khí
let bombExplosionEffect = 0;     // Timer hiệu ứng nổ bomb
let bombExplosionX = 0;          // Vị trí nổ
let bombExplosionY = 0;
let damageBoostEffect = 0;      // Timer hiệu ứng kích hoạt boost

// ===== CHUYỂN ĐỔI VŨ KHÍ =====
function switchWeapon() {
    if (!swordUnlocked) return;  // Chưa mở khóa kiếm
    if (Date.now() - lastWeaponSwitch < 300) return; // Cooldown chuyển

    lastWeaponSwitch = Date.now();
    currentWeapon = currentWeapon === 'gun' ? 'sword' : 'gun';
    weaponSwitchAnim = 20;       // 20 frame animation
    weaponSwitchEffect = 30;     // 30 frame hiệu ứng
    playSound('weaponSwitch');
}

// ===== SWORD ATTACK =====
function swordAttack() {
    if (swordSlashing) return;   // Đang chém rồi
    const cfg = WEAPON_TYPES.sword;
    if (Date.now() - lastShot < cfg.cooldown) return;

    lastShot = Date.now();
    swordSlashing = true;
    slashTimer = SLASH_DURATION;
    slashFrame = 0;
    slashHitEnemies = [];
    playSound('sword');
}

// ===== CẬP NHẬT SWORD SLASH =====
function updateSwordSlash() {
    if (!swordSlashing) return;

    slashTimer--;
    slashFrame++;

    // Hitbox active trong nửa đầu animation
    if (slashFrame <= SLASH_HITBOX_ACTIVE) {
        const cfg = WEAPON_TYPES.sword;
        const range = cfg.range;
        const damage = cfg.damage;

        // Tạo hitbox trước mặt player
        const hitbox = {
            x: player.facing === 1 ? player.x + player.w : player.x - range,
            y: player.y + 4,
            w: range,
            h: player.h - 8
        };

        // Kiểm tra va chạm với enemy thường
        for (let i = enemies.length - 1; i >= 0; i--) {
            if (slashHitEnemies.includes(i)) continue;
            if (rectCollide(hitbox, enemies[i])) {
                slashHitEnemies.push(i);
                enemies[i].hp -= damage;
                spawnParticles(enemies[i].x + 16, enemies[i].y + 20, '#ff6d00', 8);
                spawnParticles(enemies[i].x + 16, enemies[i].y + 20, '#ffea00', 5);
                playSound('hit');

                if (enemies[i].hp <= 0) {
                    spawnParticles(enemies[i].x + 16, enemies[i].y + 20, enemies[i].color, 15);
                    // Kiểm tra rơi item
                    checkItemDrop(enemies[i].x, enemies[i].y);
                    spawnGoldItem(enemies[i].x, enemies[i].y, 100);
                    enemies.splice(i, 1);
                    totalKills++;
                    if (typeof updateEnemyCountDisplay === 'function') updateEnemyCountDisplay();
                    // Cập nhật slashHitEnemies indices
                    slashHitEnemies = slashHitEnemies.filter(idx => idx < enemies.length);
                }
            }
        }

        // Kiểm tra va chạm với mini boss
        for (let i = miniBosses.length - 1; i >= 0; i--) {
            const mbKey = 'mb_' + i;
            if (slashHitEnemies.includes(mbKey)) continue;
            if (rectCollide(hitbox, miniBosses[i])) {
                slashHitEnemies.push(mbKey);
                const swordDmg = damageBoostActive ? damage * DAMAGE_BOOST_MULTIPLIER : damage;
                miniBosses[i].hp -= swordDmg;
                miniBosses[i].damageFlash = 8;
                spawnParticles(miniBosses[i].x + 24, miniBosses[i].y + 28, '#ff6d00', 8);
                playSound('hit');
                if (miniBosses[i].hp <= 0) {
                    spawnParticles(miniBosses[i].x + 24, miniBosses[i].y + 28, '#e91e63', 20);
                    playSound('die');
                    spawnSwordItem(miniBosses[i].x + 12, miniBosses[i].y);
                    checkItemDrop(miniBosses[i].x, miniBosses[i].y);
                    spawnGoldItem(miniBosses[i].x, miniBosses[i].y, 500);
                    totalKills++;
                    miniBosses.splice(i, 1);
                    updateEnemyCountDisplay();
                }
            }
        }

        // Kiểm tra va chạm với boss
        if (boss && !bossDefeated) {
            if (rectCollide(hitbox, boss)) {
                if (!slashHitEnemies.includes('boss')) {
                    slashHitEnemies.push('boss');
                    const swordDmg = damageBoostActive ? damage * DAMAGE_BOOST_MULTIPLIER : damage;
                    boss.hp -= swordDmg;
                    boss.damageFlash = 8;
                    spawnParticles(boss.x + 32, boss.y + 40, '#ff6d00', 8);
                    spawnParticles(boss.x + 32, boss.y + 40, '#ffea00', 5);
                    playSound('hit');
                    if (boss.hp <= 0) {
                        bossDefeated = true;
                        spawnParticles(boss.x + 32, boss.y + 40, '#ff6d00', 30);
                        spawnParticles(boss.x + 32, boss.y + 40, '#ffea00', 20);
                        spawnParticles(boss.x + 32, boss.y + 40, '#ff1744', 25);
                        playSound('die');
                        spawnGoldItem(boss.x + boss.w/2, boss.y + boss.h/2, 1000);
                        totalKills++;
                        if (typeof updateEnemyCountDisplay === 'function') updateEnemyCountDisplay();
                        if (document.getElementById('boss-hp-container')) {
                            document.getElementById('boss-hp-container').classList.add('hidden');
                        }
                    }
                    updateBossHPBar();
                }
            }
        }
    }

    if (slashTimer <= 0) {
        swordSlashing = false;
        slashFrame = 0;
    }
}

// ===== KIỂM TRA RƠI ITEM KHI ENEMY CHẾT =====
// Đã tắt nhặt bom và buff từ quái theo yêu cầu
function checkItemDrop(x, y) {
    return;
}

// ===== USE BOMB =====
function useBomb() {
    if (bombCount > 0) {
        bombCount--;
        document.getElementById('bombs-display').textContent = bombCount;
        
        playSound('die');
        bombExplosionEffect = 30;
        bombExplosionX = player.x + player.w / 2;
        bombExplosionY = player.y + player.h / 2;
        spawnParticles(player.x + 16, player.y + 24, '#ff6d00', 25);
        spawnParticles(player.x + 16, player.y + 24, '#ffea00', 20);
        spawnParticles(player.x + 16, player.y + 24, '#ff1744', 15);
        
        for (let i = enemies.length - 1; i >= 0; i--) {
            const e = enemies[i];
            const dist = Math.sqrt(Math.pow(e.x - player.x, 2) + Math.pow(e.y - player.y, 2));
            if (dist < BOMB_RADIUS) {
                e.hp -= BOMB_DAMAGE;
                spawnParticles(e.x + 16, e.y + 20, e.color, 10);
                if (e.hp <= 0) {
                    spawnParticles(e.x + 16, e.y + 20, e.color, 15);
                    spawnGoldItem(e.x, e.y, 100);
                    enemies.splice(i, 1);
                    totalKills++;
                }
            }
        }
        for (const mb of miniBosses) {
            const dist = Math.sqrt(Math.pow(mb.x - player.x, 2) + Math.pow(mb.y - player.y, 2));
            if (dist < BOMB_RADIUS) {
                mb.hp -= BOMB_DAMAGE;
                mb.damageFlash = 8;
                spawnParticles(mb.x + 24, mb.y + 28, '#e91e63', 8);
                // Giết mini boss
                if (mb.hp <= 0) {
                    spawnParticles(mb.x + 24, mb.y + 28, '#e91e63', 20);
                    playSound('die');
                    spawnSwordItem(mb.x + 12, mb.y);
                    spawnGoldItem(mb.x, mb.y, 500);
                    totalKills++;
                    miniBosses.splice(miniBosses.indexOf(mb), 1);
                }
            }
        }
        if (boss && !bossDefeated) {
            const dist = Math.sqrt(Math.pow(boss.x - player.x, 2) + Math.pow(boss.y - player.y, 2));
            if (dist < BOMB_RADIUS) {
                boss.hp -= BOMB_DAMAGE;
                boss.damageFlash = 8;
                if (boss.hp <= 0) {
                    bossDefeated = true;
                    spawnParticles(boss.x + 32, boss.y + 40, '#ff6d00', 30);
                    spawnParticles(boss.x + 32, boss.y + 40, '#ffea00', 20);
                    spawnParticles(boss.x + 32, boss.y + 40, '#ff1744', 25);
                    playSound('die');
                    spawnGoldItem(boss.x + boss.w/2, boss.y + boss.h/2, 1000);
                    totalKills++;
                    document.getElementById('boss-hp-container').classList.add('hidden');
                } else {
                    updateBossHPBar();
                }
            }
        }
        updateEnemyCountDisplay();
    }
}

// ===== SPAWN ITEM TỔNG QUÁT =====
function spawnDroppedItem(x, y, type) {
    droppedItems.push({
        x: x, y: y, w: 24, h: 24,
        type: type,
        vy: -3,
        onGround: false,
        bobTimer: 0, glowTimer: 0, sparkTimer: 0
    });
}

// ===== SPAWN ITEM GOLD =====
function spawnGoldItem(x, y, amount) {
    droppedItems.push({
        x: x, y: y, w: 16, h: 16,
        type: 'gold',
        amount: amount,
        vy: -4,
        vx: (Math.random() - 0.5) * 4,
        onGround: false,
        bobTimer: 0, glowTimer: 0, sparkTimer: 0
    });
}

// ===== SPAWN ITEM KIẾM =====
function spawnSwordItem(x, y) {
    droppedItems.push({
        x: x,
        y: y,
        w: 24,
        h: 24,
        type: 'sword',
        vy: -3,         // Bay lên rồi rơi xuống
        onGround: false,
        bobTimer: 0,     // Timer hiệu ứng nảy
        glowTimer: 0,
        sparkTimer: 0
    });
}

// ===== CẬP NHẬT ITEMS =====
function updateItems() {
    for (let i = droppedItems.length - 1; i >= 0; i--) {
        const item = droppedItems[i];

        // Vật lý
        if (!item.onGround) {
            if (item.vx) {
                item.x += item.vx;
            }
            item.vy += GRAVITY * 0.5;
            item.y += item.vy;

            // Kiểm tra chạm đất
            if (item.y >= GROUND_Y - item.h) {
                item.y = GROUND_Y - item.h;
                item.vy = 0;
                item.onGround = true;
            }

            // Kiểm tra chạm platform
            for (const p of platforms) {
                if (item.x + item.w > p.x && item.x < p.x + p.w) {
                    if (item.vy >= 0 && item.y + item.h >= p.y && item.y + item.h <= p.y + p.h + 5) {
                        item.y = p.y - item.h;
                        item.vy = 0;
                        item.onGround = true;
                    }
                }
            }
        }

        item.bobTimer += 0.05;
        item.glowTimer += 0.03;
        item.sparkTimer++;

        // Hiệu ứng nảy nhẹ khi trên mặt đất
        if (item.onGround) {
            item.y += Math.sin(item.bobTimer) * 0.3;
        }

        // Kiểm tra player nhặt item
        if (rectCollide(player, item)) {
            pickupItem(item);
            droppedItems.splice(i, 1);
        }
    }
}

// ===== NHẶT ITEM =====
function pickupItem(item) {
    if (item.type === 'gold') {
        playSound('weaponSwitch');
        gold += item.amount;
        document.getElementById('gold-display').textContent = gold;
        spawnParticles(player.x + 16, player.y + 24, '#ffea00', 10);
    } else if (item.type === 'sword') {
        swordUnlocked = true;
        currentWeapon = 'sword';
        swordUnlockEffect = 120;
        weaponSwitchAnim = 30;
        playSound('swordPickup');
        spawnParticles(player.x + 16, player.y + 24, '#ff6d00', 20);
        spawnParticles(player.x + 16, player.y + 24, '#ffea00', 15);
        spawnParticles(player.x + 16, player.y + 24, '#fff', 10);
        updateWeaponDisplay();
    } else if (item.type === 'bomb') {
        // ===== BOMB: gây sát thương diện rộng =====
        playSound('die');
        bombExplosionEffect = 30;
        bombExplosionX = player.x + player.w / 2;
        bombExplosionY = player.y + player.h / 2;
        spawnParticles(player.x + 16, player.y + 24, '#ff6d00', 25);
        spawnParticles(player.x + 16, player.y + 24, '#ffea00', 20);
        spawnParticles(player.x + 16, player.y + 24, '#ff1744', 15);
        // Gây damage cho tất cả enemy trong bán kính
        for (let i = enemies.length - 1; i >= 0; i--) {
            const e = enemies[i];
            const dist = Math.sqrt(Math.pow(e.x - player.x, 2) + Math.pow(e.y - player.y, 2));
            if (dist < BOMB_RADIUS) {
                e.hp -= BOMB_DAMAGE;
                spawnParticles(e.x + 16, e.y + 20, e.color, 10);
                if (e.hp <= 0) {
                    spawnParticles(e.x + 16, e.y + 20, e.color, 15);
                    checkItemDrop(e.x, e.y);
                    spawnGoldItem(e.x, e.y, 100);
                    enemies.splice(i, 1);
                    totalKills++;
                }
            }
        }
        // Damage mini bosses
        for (const mb of miniBosses) {
            const dist = Math.sqrt(Math.pow(mb.x - player.x, 2) + Math.pow(mb.y - player.y, 2));
            if (dist < BOMB_RADIUS) {
                mb.hp -= BOMB_DAMAGE;
                mb.damageFlash = 8;
                spawnParticles(mb.x + 24, mb.y + 28, '#e91e63', 8);
            }
        }
        // Damage boss
        if (boss && !bossDefeated) {
            const dist = Math.sqrt(Math.pow(boss.x - player.x, 2) + Math.pow(boss.y - player.y, 2));
            if (dist < BOMB_RADIUS) {
                boss.hp -= BOMB_DAMAGE;
                boss.damageFlash = 8;
                updateBossHPBar();
            }
        }
        updateEnemyCountDisplay();
    } else if (item.type === 'damage_boost') {
        // ===== DAMAGE BOOST: tăng sát thương 10 giây =====
        damageBoostActive = true;
        damageBoostTimer = DAMAGE_BOOST_DURATION;
        damageBoostEffect = 60;
        playSound('swordPickup');
        spawnParticles(player.x + 16, player.y + 24, '#00e676', 15);
        spawnParticles(player.x + 16, player.y + 24, '#ffea00', 10);
    }
}

// ===== CẬP NHẬT HIỆU ỨNG =====
function updateWeaponEffects() {
    if (swordUnlockEffect > 0) swordUnlockEffect--;
    if (weaponSwitchAnim > 0) weaponSwitchAnim--;
    if (weaponSwitchEffect > 0) weaponSwitchEffect--;
    if (bombExplosionEffect > 0) bombExplosionEffect--;
    if (damageBoostEffect > 0) damageBoostEffect--;

    // Đếm ngược damage boost (10 giây)
    if (damageBoostActive) {
        damageBoostTimer--;
        if (damageBoostTimer <= 0) {
            damageBoostActive = false;
            damageBoostTimer = 0;
        }
    }
}

// ===== VẼ ITEMS =====
function drawItems() {
    for (const item of droppedItems) {
        const ix = item.x - cameraX;
        const iy = item.y;
        if (ix + item.w < -10 || ix > GAME_W + 10) continue;
        const glow = 0.3 + Math.sin(item.glowTimer) * 0.3;
        const cx = ix + item.w / 2;
        const cy = iy + item.h / 2;

        if (item.type === 'sword') {
            ctx.globalAlpha = 0.2 + glow * 0.3;
            ctx.fillStyle = '#ff6d00';
            ctx.beginPath(); ctx.arc(cx, cy, 18 + glow * 5, 0, Math.PI * 2); ctx.fill();
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#e0e0e0';
            ctx.save(); ctx.translate(cx, cy); ctx.rotate(-Math.PI / 4);
            ctx.fillRect(-2, -14, 4, 20);
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.moveTo(-2, -14); ctx.lineTo(0, -18); ctx.lineTo(2, -14); ctx.fill();
            ctx.fillStyle = '#8d6e63'; ctx.fillRect(-3, 6, 6, 6);
            ctx.fillStyle = '#ffd600'; ctx.fillRect(-5, 4, 10, 3);
            ctx.restore();
        } else if (item.type === 'bomb') {
            // Bomb - hình tròn đỏ
            ctx.globalAlpha = 0.2 + glow * 0.3;
            ctx.fillStyle = '#ff1744';
            ctx.beginPath(); ctx.arc(cx, cy, 16 + glow * 4, 0, Math.PI * 2); ctx.fill();
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#424242';
            ctx.beginPath(); ctx.arc(cx, cy + 2, 10, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#616161';
            ctx.beginPath(); ctx.arc(cx, cy + 2, 7, 0, Math.PI * 2); ctx.fill();
            // Ngòi nổ
            ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(cx + 4, cy - 7);
            ctx.quadraticCurveTo(cx + 10, cy - 14, cx + 6, cy - 16); ctx.stroke();
            ctx.fillStyle = '#ffea00'; ctx.globalAlpha = 0.7 + glow * 0.3;
            ctx.fillRect(cx + 4, cy - 18, 4, 4); ctx.globalAlpha = 1;
            ctx.font = '6px "Press Start 2P", monospace';
            ctx.fillStyle = '#ff1744'; ctx.textAlign = 'center';
            ctx.fillText('BOMB', cx, iy - 4); ctx.textAlign = 'left';
        } else if (item.type === 'damage_boost') {
            // Damage Boost - hộp xanh lá
            ctx.globalAlpha = 0.2 + glow * 0.3;
            ctx.fillStyle = '#00e676';
            ctx.beginPath(); ctx.arc(cx, cy, 16 + glow * 4, 0, Math.PI * 2); ctx.fill();
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#1b5e20'; ctx.fillRect(ix + 2, iy + 2, 20, 20);
            ctx.fillStyle = '#4caf50'; ctx.fillRect(ix + 4, iy + 4, 16, 16);
            // Mũi tên lên
            ctx.fillStyle = '#fff'; ctx.beginPath();
            ctx.moveTo(cx, iy + 5); ctx.lineTo(cx + 6, iy + 13);
            ctx.lineTo(cx + 2, iy + 13); ctx.lineTo(cx + 2, iy + 19);
            ctx.lineTo(cx - 2, iy + 19); ctx.lineTo(cx - 2, iy + 13);
            ctx.lineTo(cx - 6, iy + 13); ctx.fill();
            ctx.font = '5px "Press Start 2P", monospace';
            ctx.fillStyle = '#00e676'; ctx.textAlign = 'center';
            ctx.fillText('DMG UP', cx, iy - 4); ctx.textAlign = 'left';
        } else if (item.type === 'gold') {
            // Vẽ đồng tiền vàng
            ctx.globalAlpha = 0.2 + glow * 0.3;
            ctx.fillStyle = '#ffea00';
            ctx.beginPath(); ctx.arc(cx, cy, 12 + glow * 4, 0, Math.PI * 2); ctx.fill();
            ctx.globalAlpha = 1;
            
            ctx.fillStyle = '#ffd600';
            ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#f57f17';
            ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.font = '6px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('$', cx, cy + 2);
            ctx.textAlign = 'left';
        }
        // Spark chung
        if (item.sparkTimer % 10 === 0) {
            const color = item.type === 'bomb' ? '#ff1744' : (item.type === 'damage_boost' ? '#00e676' : '#ffea00');
            spawnParticles(cx + cameraX + (Math.random() - 0.5) * 20, cy + (Math.random() - 0.5) * 20, color, 1);
        }
    }
    // Hiệu ứng Bomb nổ
    if (bombExplosionEffect > 0) {
        const prog = 1 - bombExplosionEffect / 30;
        const bex = bombExplosionX - cameraX, bey = bombExplosionY;
        ctx.globalAlpha = 0.4 * (1 - prog);
        ctx.fillStyle = '#ff6d00';
        ctx.beginPath(); ctx.arc(bex, bey, BOMB_RADIUS * prog, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.6 * (1 - prog);
        ctx.strokeStyle = '#ffea00'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(bex, bey, BOMB_RADIUS * prog * 0.7, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
    }
    // Damage Boost indicator trên player
    if (damageBoostActive) {
        const px = player.x - cameraX + player.w / 2;
        const secs = Math.ceil(damageBoostTimer / 60);
        ctx.font = '7px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#00e676';
        ctx.globalAlpha = 0.6 + Math.sin(Date.now() * 0.01) * 0.3;
        ctx.fillText('DMG x' + DAMAGE_BOOST_MULTIPLIER + ' ' + secs + 's', px, player.y - 15);
        ctx.globalAlpha = 0.1;
        ctx.strokeStyle = '#00e676'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, player.y + player.h / 2, 25, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1; ctx.textAlign = 'left';
    }
}

// ===== VẼ SWORD SLASH EFFECT (dài hơn) =====
function drawSwordSlash() {
    if (!swordSlashing) return;

    const px = player.x - cameraX;
    const py = player.y;
    const progress = slashFrame / SLASH_DURATION;
    const range = WEAPON_TYPES.sword.range; // 100px

    ctx.save();

    if (player.facing === 1) {
        // Chém sang phải
        const slashX = px + player.w;
        const slashY = py + player.h / 2;

        // Arc slash effect với tầm xa hơn
        ctx.translate(slashX, slashY);
        const startAngle = -Math.PI / 2 - 0.6;
        const sweepAngle = Math.PI * 0.8 * progress;

        // Trail glow - lớn hơn
        ctx.globalAlpha = 0.4 * (1 - progress);
        ctx.strokeStyle = '#ffea00';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.arc(0, 0, range * 0.6, startAngle, startAngle + sweepAngle);
        ctx.stroke();

        // Main slash - dài hơn
        ctx.globalAlpha = 0.8 * (1 - progress * 0.4);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, range * 0.5 + progress * 25, startAngle, startAngle + sweepAngle);
        ctx.stroke();

        // Inner slash
        ctx.globalAlpha = 0.6 * (1 - progress * 0.3);
        ctx.strokeStyle = '#ff6d00';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, range * 0.35 + progress * 15, startAngle, startAngle + sweepAngle);
        ctx.stroke();

        // Tip spark
        if (progress < 0.8) {
            const tipAngle = startAngle + sweepAngle;
            const tipX = Math.cos(tipAngle) * (range * 0.5 + progress * 25);
            const tipY = Math.sin(tipAngle) * (range * 0.5 + progress * 25);
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(tipX, tipY, 4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffea00';
            ctx.globalAlpha = 0.7;
            ctx.beginPath(); ctx.arc(tipX, tipY, 8, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ff6d00';
            ctx.globalAlpha = 0.4;
            ctx.beginPath(); ctx.arc(tipX, tipY, 14, 0, Math.PI * 2); ctx.fill();
        }
    } else {
        // Chém sang trái
        const slashX = px;
        const slashY = py + player.h / 2;

        ctx.translate(slashX, slashY);
        const startAngle = -Math.PI / 2 + 0.6;
        const sweepAngle = -Math.PI * 0.8 * progress;

        ctx.globalAlpha = 0.4 * (1 - progress);
        ctx.strokeStyle = '#ffea00';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.arc(0, 0, range * 0.6, startAngle, startAngle + sweepAngle, true);
        ctx.stroke();

        ctx.globalAlpha = 0.8 * (1 - progress * 0.4);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, range * 0.5 + progress * 25, startAngle, startAngle + sweepAngle, true);
        ctx.stroke();

        ctx.globalAlpha = 0.6 * (1 - progress * 0.3);
        ctx.strokeStyle = '#ff6d00';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, range * 0.35 + progress * 15, startAngle, startAngle + sweepAngle, true);
        ctx.stroke();

        if (progress < 0.8) {
            const tipAngle = startAngle + sweepAngle;
            const tipX = Math.cos(tipAngle) * (range * 0.5 + progress * 25);
            const tipY = Math.sin(tipAngle) * (range * 0.5 + progress * 25);
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(tipX, tipY, 4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffea00';
            ctx.globalAlpha = 0.7;
            ctx.beginPath(); ctx.arc(tipX, tipY, 8, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ff6d00';
            ctx.globalAlpha = 0.4;
            ctx.beginPath(); ctx.arc(tipX, tipY, 14, 0, Math.PI * 2); ctx.fill();
        }
    }

    ctx.restore();
}

// ===== VẼ HIỆU ỨNG MỞ KHÓA KIẾM =====
function drawSwordUnlockEffect() {
    if (swordUnlockEffect <= 0) return;

    const alpha = swordUnlockEffect / 120;

    // Flash màn hình
    if (swordUnlockEffect > 100) {
        ctx.globalAlpha = (swordUnlockEffect - 100) / 20 * 0.3;
        ctx.fillStyle = '#ff6d00';
        ctx.fillRect(0, 0, GAME_W, GAME_H);
    }

    // Text "SWORD UNLOCKED!"
    if (swordUnlockEffect > 20) {
        ctx.globalAlpha = Math.min(1, alpha * 1.5);
        ctx.font = 'bold 24px "Press Start 2P", monospace';
        ctx.textAlign = 'center';

        // Shadow
        ctx.fillStyle = '#000';
        ctx.fillText('SWORD UNLOCKED!', GAME_W / 2 + 2, GAME_H / 2 - 60 + 2);

        // Main text
        const gradient = ctx.createLinearGradient(GAME_W / 2 - 150, 0, GAME_W / 2 + 150, 0);
        gradient.addColorStop(0, '#ff6d00');
        gradient.addColorStop(0.5, '#ffea00');
        gradient.addColorStop(1, '#ff6d00');
        ctx.fillStyle = gradient;
        ctx.fillText('SWORD UNLOCKED!', GAME_W / 2, GAME_H / 2 - 60);

        // Sub text
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.fillStyle = '#fff';
        ctx.globalAlpha = alpha;
        ctx.fillText('Press Q to switch weapons', GAME_W / 2, GAME_H / 2 - 35);

        ctx.textAlign = 'left';
    }

    ctx.globalAlpha = 1;
}

// ===== VẼ HIỆU ỨNG CHUYỂN VŨ KHÍ =====
function drawWeaponSwitchEffect() {
    if (weaponSwitchEffect <= 0) return;

    const alpha = weaponSwitchEffect / 30;
    const cfg = WEAPON_TYPES[currentWeapon];

    // Vòng tròn quanh player
    const px = player.x - cameraX + player.w / 2;
    const py = player.y + player.h / 2;
    const radius = 30 + (30 - weaponSwitchEffect) * 1.5;

    ctx.globalAlpha = alpha * 0.4;
    ctx.strokeStyle = cfg.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Text nhỏ phía trên player
    ctx.globalAlpha = alpha;
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = cfg.color;
    ctx.fillText(cfg.name, px, player.y - cameraX > 0 ? py - 35 : py - 35);
    ctx.fillText(cfg.name, px, player.y - 10);
    ctx.textAlign = 'left';

    ctx.globalAlpha = 1;
}

// ===== CẬP NHẬT HUD VŨ KHÍ =====
function updateWeaponDisplay() {
    const el = document.getElementById('weapon-display');
    if (!el) return;
    const cfg = WEAPON_TYPES[currentWeapon];
    el.textContent = cfg.icon + ' ' + cfg.name;
    el.style.color = cfg.color;
    el.style.textShadow = `0 0 8px ${cfg.color}`;
}

// ===== RESET WEAPON STATE =====
function resetWeaponState() {
    currentWeapon = 'gun';
    swordUnlocked = false;
    swordSlashing = false;
    slashTimer = 0;
    slashFrame = 0;
    slashHitEnemies = [];
    droppedItems = [];
    swordUnlockEffect = 0;
    weaponSwitchAnim = 0;
    weaponSwitchEffect = 0;
    damageBoostActive = false;
    damageBoostTimer = 0;
    bombExplosionEffect = 0;
    damageBoostEffect = 0;
    updateWeaponDisplay();
}
