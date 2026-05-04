// NINJA SHADOW - ADVANCED PLAYER SYSTEM
// Upgradeable Stats, Advanced Combo, and Skills

const player = {
    x: 100, y: 0, w: 32, h: 48,
    vx: 0, vy: 0, onGround: false,
    facing: 1,
    hp: 100, maxHp: 100,
    invincible: 0,
    state: 'idle', stateTimer: 0,
    
    // Stats (Upgradeable)
    damageMult: 1.0,
    speedBonus: 0,
    cdReduction: 0, // 0 to 60 (frames)
    
    // Combat
    combo: 0,
    comboTimer: 0,
    lastAttackType: 'normal',
    
    // Cooldowns
    skill1Cd: 0, skill1MaxCd: 180, // Spin
    skill2Cd: 0, skill2MaxCd: 300, // Dash Stab
    skill3Cd: 0, skill3MaxCd: 240, // Sword Wave
    dashCd: 0, dashMaxCd: 60,
    shurikenCd: 0, shurikenMaxCd: 45, // 0.75s
    
    // Jump stats
    jumpCount: 0, maxJumps: 2
};

let playerAnimFrame = 0;
let playerAnimTimer = 0;

function resetPlayer() {
    // Bảo vệ maxHp khỏi các giá trị undefined/null/0 từ save game
    if (!player.maxHp || player.maxHp <= 0) player.maxHp = 100;
    player.hp = player.maxHp;

    player.x = 100;
    player.y = GROUND_Y - 48;
    
    console.log("=== DEBUG POSITION ===");
    console.log("Spawn Y:", player.y);
    console.log("Player HP:", player.hp);
    
    player.vx = 0; player.vy = 0;
    player.onGround = false;
    player.facing = 1;
    player.hp = player.maxHp;
    player.invincible = 60; // SAFE ZONE: Bất tử 1 giây đầu tiên
    player.state = 'idle';
    player.stateTimer = 0;
    player.combo = 0;
    player.skill1Cd = 0; player.skill2Cd = 0; player.skill3Cd = 0; player.dashCd = 0; player.shurikenCd = 0;
    player.jumpCount = 0;
}

function updatePlayer() {
    const left = keys['KeyA'] || keys['ArrowLeft'];
    const right = keys['KeyD'] || keys['ArrowRight'];
    const jump = keys['KeyW'] || keys['ArrowUp'];
    const crouch = keys['KeyS'] || keys['ArrowDown'];
    const attack = keys['KeyJ'];
    const k1 = keys['KeyK']; // Spin
    const k2 = keys['KeyL']; // Dash Stab
    const k3 = keys['KeyU']; // Sword Wave (New)
    const dash = keys['ShiftLeft'] || keys['ShiftRight'];

    // Timers
    if (player.skill1Cd > 0) player.skill1Cd = Math.max(0, player.skill1Cd - 1);
    if (player.skill2Cd > 0) player.skill2Cd = Math.max(0, player.skill2Cd - 1);
    if (player.skill3Cd > 0) player.skill3Cd = Math.max(0, player.skill3Cd - 1);
    if (player.dashCd > 0) player.dashCd = Math.max(0, player.dashCd - 1);
    if (player.shurikenCd > 0) player.shurikenCd = Math.max(0, player.shurikenCd - 1);
    if (player.invincible > 0) player.invincible--;
    if (player.comboTimer > 0) {
        player.comboTimer--;
        if (player.comboTimer <= 0) player.combo = 0;
    }

    // State machine
    if (['attack', 'skill1', 'skill2', 'skill3', 'dash', 'downward'].includes(player.state)) {
        player.stateTimer--;
        if (player.stateTimer <= 0) player.state = 'idle';
        
        // Special logic during state
        if (player.state === 'downward') {
            player.vy = 15;
            if (player.onGround) {
                player.state = 'idle';
                screenShake(10);
                checkMeleeHitbox(150, 15 * player.damageMult, '#ffea00', true);
                playSound('hit');
            }
        }
    } else {
        // Movement
        const currentSpeed = (PLAYER_SPEED + player.speedBonus);
        if (left) {
            player.vx = -currentSpeed;
            player.facing = -1;
            if (player.onGround) player.state = 'run';
        } else if (right) {
            player.vx = currentSpeed;
            player.facing = 1;
            if (player.onGround) player.state = 'run';
        } else {
            player.vx = 0;
            if (player.onGround) player.state = crouch ? 'crouch' : 'idle';
        }

        // Jump / Downward Strike / Double Jump
        if (jump && !prevKeys['jump']) {
            if (player.onGround) {
                player.vy = JUMP_FORCE;
                player.onGround = false;
                player.state = 'jump';
                player.jumpCount = 1;
                playSound('jump');
            } else if (player.jumpCount < player.maxJumps) {
                player.vy = JUMP_FORCE * 1.2;
                player.state = 'jump';
                player.jumpCount++;
                spawnParticles(player.x + player.w/2, player.y + player.h, '#fff', 15);
                playSound('jump');
            }
        } else if (!player.onGround && crouch && attack) {
            player.state = 'downward';
            player.stateTimer = 60;
            playSound('sword');
        }

        // Combat triggers
        const shuriken = keys['Space'] || keys['Mouse0'];
        if (shuriken && player.shurikenCd <= 0 && player.state !== 'dash' && player.state !== 'skill2') {
            player.shurikenCd = player.shurikenMaxCd;
            player.state = 'throw';
            player.stateTimer = 20;
            playerAnimFrame = 0;
            playSound('sword');
            playerProjectiles.push(new Projectile(player.x + player.w/2, player.y + player.h/2, mouseX + cameraX, mouseY, 15, 15 * player.damageMult, true));
        }
        else if (attack && player.comboTimer < 40) startComboAttack();
        else if (k1 && player.skill1Cd <= 0) startSkill1();
        else if (k2 && player.skill2Cd <= 0) startSkill2();
        else if (k3 && player.skill3Cd <= 0) startSkill3();
        else if (dash && player.dashCd <= 0) startDash();
    }
    
    prevKeys['jump'] = jump;

    // Physics
    player.vy += GRAVITY;
    player.x += player.vx;
    player.y += player.vy;

    // Boundaries X
    if (player.x < 0) player.x = 0;
    const lw = getCurrentLevelWidth();
    if (player.x > lw - player.w) player.x = lw - player.w;

    // Simple platform/ground collision
    player.onGround = false;
    for (const p of platforms) {
        // X-axis intersection
        if (player.x < p.x + p.w && player.x + player.w > p.x) {
            // Y-axis intersection: Check if player was above the platform last frame AND is below it this frame
            // Hoặc đơn giản là đang rơi và chạm mặt trên của platform
            const previousBottom = player.y - player.vy + player.h;
            if (player.vy >= 0 && player.y + player.h >= p.y && previousBottom <= p.y + 20) {
                console.log("HIT GROUND");
                player.y = p.y - player.h;
                player.vy = 0;
                player.onGround = true;
                player.jumpCount = 0;
                break;
            }
        }
    }
    
    // Fall death (Gap) - Cần 1 khoảng delay 1 giây đầu sau khi start game để tránh lỗi check vị trí sai
    if (typeof gameStartTime !== 'undefined' && Date.now() - gameStartTime > 1000) {
        if (player.y > GAME_H + 100) {
            console.log("DEBUG: Player fell off map! Player Y:", player.y);
            player.hp = 0;
            // Death is now handled by checkGameOver in main.js
        }
    }

    // Anim
    if (playerAnimTimer++ > 5) { playerAnimFrame++; playerAnimTimer = 0; }
}

function startComboAttack() {
    player.state = 'attack';
    player.combo++;
    if (player.combo > 4) player.combo = 1;
    player.stateTimer = 15;
    player.comboTimer = 50;
    player.vx = player.facing * (3 + player.combo);
    playSound('sword');
    
    // Combo FX - Tăng range từ 60 lên 80 để dễ hit
    const dmg = (10 + player.combo * 5) * player.damageMult;
    checkMeleeHitbox(80, dmg, player.combo === 4 ? '#ff1744' : '#fff');
    if (player.combo === 4) screenShake(5);
}

function startSkill1() { // Spin
    player.state = 'skill1';
    player.stateTimer = 40;
    player.skill1Cd = Math.max(60, player.skill1MaxCd - player.cdReduction);
    playSound('sword');
    checkMeleeHitbox(120, 25 * player.damageMult, '#00e5ff', true);
}

function startSkill2() { // Dash Stab
    player.state = 'skill2';
    player.stateTimer = 25;
    player.skill2Cd = Math.max(60, player.skill2MaxCd - player.cdReduction);
    player.vx = player.facing * 15;
    playSound('sword');
    checkMeleeHitbox(150, 40 * player.damageMult, '#ff1744');
}

function startSkill3() { // Sword Wave
    player.state = 'skill3';
    player.stateTimer = 20;
    player.skill3Cd = Math.max(60, player.skill3MaxCd - player.cdReduction);
    playSound('sword');
    spawnSwordWave(player.x + player.w/2, player.y + 10, player.facing);
}

function startDash() {
    player.state = 'dash';
    player.stateTimer = 20;
    player.dashCd = player.dashMaxCd;
    player.vx = player.facing * (DASH_SPEED + player.speedBonus);
    spawnParticles(player.x, player.y + 24, 'rgba(0, 229, 255, 0.5)', 15);
}

function checkMeleeHitbox(range, damage, pColor, isAoe = false) {
    let hb;
    if (isAoe) {
        // AOE attack (phía trước + phía sau)
        hb = {
            x: player.x - range,
            y: player.y,
            w: range * 2 + player.w,
            h: player.h
        };
    } else {
        // Directional attack (chỉ phía facing)
        if (player.facing === 1) {
            // Hướng phải: hitbox từ player.w đến range phía trước
            hb = {
                x: player.x + player.w,
                y: player.y,
                w: range,
                h: player.h
            };
        } else {
            // Hướng trái: hitbox từ player.x về phía sau
            hb = {
                x: player.x - range,
                y: player.y,
                w: range,
                h: player.h
            };
        }
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (rectCollide(hb, e)) {
            e.hp -= damage;
            e.flash = 5;
            spawnParticles(e.x + 16, e.y + 20, pColor, 12);
            playSound('hit');
            if (e.hp <= 0) {
                checkEnemyDrop(e.x, e.y);
                enemies.splice(i, 1);
                totalKills++;
            }
        }
    }
}

function playerHit(dmg) {
    if (godMode || player.state === 'dash' || player.invincible > 0) return;
    
    console.log("DEBUG: Player taking damage!", dmg, "| Current HP:", player.hp);
    
    player.hp -= dmg;
    player.invincible = 60;
    screenShake(8);
    spawnParticles(player.x + 16, player.y + 24, '#ff1744', 10);
    
    if (player.hp <= 0) {
        player.hp = 0; // Ensures checkGameOver catches it
    }
}

function drawPlayer() {
    const px = player.x - cameraX, py = player.y;
    if (player.invincible > 0 && Math.floor(player.invincible / 4) % 2) return;
    
    // Determine animation from state
    let anim = 'idle';
    if (player.state === 'throw') anim = 'throw';
    else if (player.state === 'dash' || player.state === 'skill2') anim = 'dash';
    else if (player.state === 'attack' || player.state === 'skill1' || player.state === 'skill3') anim = 'attack';
    else if (player.state === 'run') anim = 'run';
    else if (player.vy < 0) anim = 'jump';
    else if (player.vy > 1) anim = 'fall';

    // Draw sprite scaled to fit player size (sprite is 128x205, player is 32x48)
    const cfg = SPRITE_CONFIG['player'];
    const img = sprites['player'];
    const ready = spritesReady['player'];
    
    if (ready && img && cfg && cfg.anims[anim]) {
        const animDef = cfg.anims[anim];
        const fw = cfg.frameW;
        const fh = cfg.frameH;
        const col = animDef.start + (Math.abs(playerAnimFrame) % animDef.count);
        const row = animDef.row;
        
        // Scale: draw 64x64 centered on the player hitbox
        const drawW = 64;
        const drawH = 64;
        const drawX = px + player.w / 2 - drawW / 2;
        const drawY = py + player.h - drawH;
        
        ctx.save();
        if (player.facing === -1) {
            ctx.translate(drawX + drawW, drawY);
            ctx.scale(-1, 1);
            ctx.drawImage(img, col * fw, row * fh, fw, fh, 0, 0, drawW, drawH);
        } else {
            ctx.drawImage(img, col * fw, row * fh, fw, fh, drawX, drawY, drawW, drawH);
        }
        ctx.restore();
    } else {
        // Fallback to procedural drawing if sprites not loaded
        ctx.save();
        ctx.translate(px + player.w/2, py);
        if (player.facing === -1) ctx.scale(-1, 1);
        ctx.fillStyle = (player.state === 'dash' || player.state === 'skill2') ? 'rgba(0, 229, 255, 0.6)' : '#333';
        if (player.state === 'crouch') {
            ctx.fillRect(-14, 20, 28, 28);
        } else if (player.state === 'downward') {
            ctx.fillStyle = '#ffea00'; ctx.fillRect(-10, 0, 20, 48);
        } else {
            ctx.fillRect(-10, 10, 20, 38);
            ctx.fillStyle = '#ffe0b2'; ctx.fillRect(-6, -4, 14, 12);
            ctx.fillStyle = (player.state === 'dash' || player.state === 'skill2') ? '#fff' : '#00e5ff'; ctx.fillRect(2, 0, 4, 3);
            ctx.fillStyle = '#b71c1c'; ctx.fillRect(-12, 8, 24, 6);
        }
        ctx.restore();
    }

    if (['attack', 'skill1', 'skill2', 'skill3'].includes(player.state)) {
        ctx.save();
        ctx.translate(px + player.w/2, py);
        if (player.facing === -1) ctx.scale(-1, 1);
        drawWeaponFX();
        ctx.restore();
    }
}

function drawWeaponFX() {
    const t = Date.now();
    if (player.state === 'attack') {
        // Normal Slash with Glow
        const angle = (player.combo % 2 === 0) ? -Math.PI/4 : Math.PI/4;
        ctx.rotate(angle);
        
        // Slash Trail
        const grad = ctx.createLinearGradient(0, 0, 60, 0);
        grad.addColorStop(0, 'rgba(255,255,255,0.8)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, -4, 60, 8);
        
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, -1, 65, 2);
    } else if (player.state === 'skill1') {
        // Spin Attack Effect
        ctx.rotate(t * 0.05);
        for(let i=0; i<3; i++) {
            ctx.rotate(Math.PI * 2 / 3);
            const g = ctx.createLinearGradient(0, 0, 70, 0);
            g.addColorStop(0, '#00e5ff');
            g.addColorStop(1, 'transparent');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(0, -5); ctx.lineTo(70, 0); ctx.lineTo(0, 5);
            ctx.fill();
        }
        ctx.beginPath(); ctx.arc(0, 0, 55, 0, Math.PI*2); 
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.5)'; ctx.lineWidth = 15; ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    } else if (player.state === 'skill2') {
        // Dash Stab (Crimson Streak)
        const g = ctx.createLinearGradient(0, 0, 150, 0);
        g.addColorStop(0, '#fff');
        g.addColorStop(0.3, '#ff1744');
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g;
        ctx.fillRect(0, 10, 150, 25);
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 18, 160, 4);
    } else if (player.state === 'skill3') {
        // Sword Wave Charge
        const pulse = 0.5 + Math.sin(t * 0.02) * 0.5;
        ctx.fillStyle = `rgba(0, 229, 255, ${pulse * 0.6})`;
        ctx.beginPath(); ctx.arc(0, 20, 35 + pulse * 15, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 15, 50, 12);
    }
}
