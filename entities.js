// ===== ENTITIES.JS - CÁC CLASS MỚI TÁCH RÕ RÀNG =====

var playerProjectiles = [];
var enemyProjectiles = [];
var flyingEnemies = [];
var traps = [];

class Projectile {
    constructor(x, y, targetX, targetY, speed, damage, isPlayer = true) {
        this.x = x;
        this.y = y;
        this.w = 16;
        this.h = 16;
        const angle = Math.atan2(targetY - y, targetX - x);
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.damage = damage;
        this.isPlayer = isPlayer;
        this.rotation = 0;
        this.active = true;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.rotation += 0.3;

        const lw = getCurrentLevelWidth();
        if (this.x < cameraX - 200 || this.x > cameraX + GAME_W + 200 || this.y < -100 || this.y > GAME_H + 100) {
            this.active = false;
        }
    }

    draw() {
        ctx.save();
        ctx.translate(this.x - cameraX + this.w / 2, this.y + this.h / 2);
        ctx.rotate(this.rotation);
        if (this.isPlayer) {
            // Beautiful Ninja Shuriken
            const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 12);
            glow.addColorStop(0, 'rgba(0, 229, 255, 0.5)');
            glow.addColorStop(1, 'rgba(0, 229, 255, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI*2); ctx.fill();

            ctx.fillStyle = '#00e5ff';
            ctx.beginPath();
            for (let i = 0; i < 4; i++) {
                ctx.rotate(Math.PI / 2);
                ctx.moveTo(0, -8);
                ctx.lineTo(3, 0);
                ctx.lineTo(0, 3);
                ctx.lineTo(-3, 0);
                ctx.fill();
            }
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI*2); ctx.fill();

            // Trail (Particles spawned in update would be better, but let's use a small pulse here or spawn)
            if (Math.random() < 0.3) spawnParticles(this.x + this.w/2, this.y + this.h/2, 'rgba(0, 229, 255, 0.3)', 1);
        } else {
            // Enemy fireball
            const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 12);
            glow.addColorStop(0, '#fff');
            glow.addColorStop(0.3, '#ff5252');
            glow.addColorStop(1, 'rgba(255,23,68,0)');
            ctx.fillStyle = glow;
            ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();

            ctx.fillStyle = '#ff1744';
            ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffea00';
            ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    }
}

class Trap {
    constructor(x, y) {
        this.x = x;
        this.baseY = y;
        this.targetY = y - 100;
        this.y = y;
        this.w = 60;
        this.h = 120;
        this.state = 'idle';
        this.timer = 60 + Math.random() * 120;
        this.active = true;
    }

    update() {
        if (this.state === 'idle') {
            this.timer--;
            if (this.timer <= 0) this.state = 'rising';
        } else if (this.state === 'rising') {
            this.y -= 10;
            if (this.y <= this.targetY) {
                this.y = this.targetY;
                this.state = 'active';
                this.timer = 60;
                screenShake(3);
            }
        } else if (this.state === 'active') {
            this.timer--;
            if (this.timer <= 0) this.state = 'falling';

            if (rectCollide(player, this)) {
                playerHit(20);
            }
        } else if (this.state === 'falling') {
            this.y += 5;
            if (this.y >= this.baseY) {
                this.y = this.baseY;
                this.state = 'idle';
                this.timer = 120 + Math.random() * 60;
            }
        }
    }

    draw() {
        const tx = this.x - cameraX;
        if (tx < -100 || tx > GAME_W + 100) return;
        ctx.save();
        const isActive = this.state === 'active';
        const isRising = this.state === 'rising';
        // Wooden base
        ctx.fillStyle = '#5d4037';
        ctx.fillRect(tx + 5, this.y, this.w - 10, 12);
        ctx.fillStyle = '#4e342e';
        ctx.fillRect(tx + 8, this.y + 2, this.w - 16, 3);
        // 3 bamboo spikes
        for (let s = 0; s < 3; s++) {
            const sx = tx + 10 + s * 18;
            const spikeH = 45 + s * 5;
            // Spike body
            const grad = ctx.createLinearGradient(sx, this.y, sx, this.y - spikeH);
            grad.addColorStop(0, '#8d6e63');
            grad.addColorStop(0.6, '#a1887f');
            grad.addColorStop(1, isActive ? '#ff1744' : '#d7ccc8');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(sx, this.y);
            ctx.lineTo(sx + 8, this.y);
            ctx.lineTo(sx + 4, this.y - spikeH);
            ctx.fill();
            // Spike tip glow
            if (isActive || isRising) {
                ctx.fillStyle = 'rgba(255,23,68,0.8)';
                ctx.beginPath();
                ctx.arc(sx + 4, this.y - spikeH, 3, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = 'rgba(255,23,68,0.2)';
                ctx.beginPath();
                ctx.arc(sx + 4, this.y - spikeH, 7, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        // Warning shimmer when active
        if (isActive) {
            ctx.strokeStyle = `rgba(255,23,68,${0.3 + Math.sin(Date.now()/80)*0.3})`;
            ctx.lineWidth = 1;
            ctx.strokeRect(tx + 2, this.y - 50, this.w - 4, 60);
        }
        ctx.restore();
    }
}

class FallingSpike {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.baseY = y;
        this.w = 20;
        this.h = 40;
        this.vy = 0;
        this.active = true;
        this.state = 'waiting'; // waiting, falling, reset
        this.timer = 0;
    }
    update() {
        if (this.state === 'waiting') {
            const dist = Math.abs(player.x - this.x);
            if (dist < 100 && player.y > this.y) {
                this.state = 'falling';
            }
        } else if (this.state === 'falling') {
            this.vy += 0.5;
            this.y += this.vy;
            if (this.y > GAME_H) {
                this.state = 'reset';
                this.timer = 120;
            }
            if (rectCollide(player, this)) {
                playerHit(30);
                this.state = 'reset';
                this.timer = 120;
            }
        } else if (this.state === 'reset') {
            this.timer--;
            if (this.timer <= 0) {
                this.y = this.baseY;
                this.vy = 0;
                this.state = 'waiting';
            }
        }
    }
    draw() {
        const tx = this.x - cameraX;
        if (tx < -50 || tx > GAME_W + 50) return;
        ctx.save();
        const isFalling = this.state === 'falling';
        // Kunai blade
        const grad = ctx.createLinearGradient(tx + this.w/2, this.y, tx + this.w/2, this.y + this.h);
        grad.addColorStop(0, '#b0bec5');
        grad.addColorStop(0.5, '#eceff1');
        grad.addColorStop(1, isFalling ? '#ff1744' : '#90a4ae');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(tx + 3, this.y);
        ctx.lineTo(tx + this.w - 3, this.y);
        ctx.lineTo(tx + this.w / 2, this.y + this.h);
        ctx.fill();
        // Handle wrap
        ctx.fillStyle = '#4e342e';
        ctx.fillRect(tx + 5, this.y, this.w - 10, 8);
        ctx.fillStyle = '#795548';
        ctx.fillRect(tx + 6, this.y + 2, 3, 4);
        ctx.fillRect(tx + 11, this.y + 2, 3, 4);
        // Blade shine
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.moveTo(tx + this.w/2 - 1, this.y + 8);
        ctx.lineTo(tx + this.w/2 + 1, this.y + 8);
        ctx.lineTo(tx + this.w/2, this.y + this.h - 5);
        ctx.fill();
        // Danger glow when falling
        if (isFalling) {
            ctx.fillStyle = 'rgba(255,23,68,0.3)';
            ctx.beginPath();
            ctx.arc(tx + this.w/2, this.y + this.h, 8, 0, Math.PI * 2);
            ctx.fill();
        }
        // Warning shake when waiting (player nearby)
        if (this.state === 'waiting') {
            const dist = Math.abs(player.x - this.x);
            if (dist < 120 && player.y > this.y) {
                ctx.fillStyle = 'rgba(255,200,0,0.5)';
                ctx.fillRect(tx + this.w/2 - 1, this.y - 4, 2, 4);
            }
        }
        ctx.restore();
    }
}

class FlyingEnemy {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.startY = y;
        this.w = 36;
        this.h = 30;
        this.type = type;
        this.hp = type === 1 ? 20 : 30;
        this.maxHp = this.hp;
        this.vx = -2.5;
        this.wavePhase = Math.random() * Math.PI * 2;
        this.shootCd = 50 + Math.random() * 50;
        this.flash = 0;
        this.shootFlash = 0;
        this.color = type === 1 ? '#ba68c8' : '#ab47bc';
        this.active = true;
    }

    update() {
        if (this.flash > 0) this.flash--;
        if (this.shootFlash > 0) this.shootFlash--;

        this.x += this.vx;
        // Use separate phase for smooth vertical movement
        this.wavePhase += 0.03;
        this.y = this.startY + Math.sin(this.wavePhase) * 80;

        if (this.x < 0 || this.x > getCurrentLevelWidth()) this.vx *= -1;

        if (this.type === 2 && currentLevel >= 2) {
            if (Math.abs(player.x - this.x) < 400) {
                this.shootCd--;
                if (this.shootCd <= 0) {
                    enemyProjectiles.push(new Projectile(this.x + this.w / 2, this.y + this.h, player.x + player.w / 2, player.y + player.h / 2, 6, 10, false));
                    this.shootCd = 120 + Math.random() * 60;
                    this.shootFlash = 10;
                }
            }
        }

        if (rectCollide(player, this)) playerHit(15);
    }

    draw() {
        const ex = this.x - cameraX;
        if (ex < -50 || ex > GAME_W) return;
        ctx.save();
        if (this.flash > 0) ctx.filter = 'brightness(5)';
        const cx = ex + this.w / 2;
        const cy = this.y + this.h / 2;
        const wingOffset = Math.sin(Date.now() / 100) * 12;
        const isType2 = this.type === 2;
        // Shadow beneath
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(cx, this.y + this.h + 5, 14, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        // Body - dark crow/bat shape
        const bodyGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 18);
        bodyGrad.addColorStop(0, isType2 ? '#7b1fa2' : '#4a148c');
        bodyGrad.addColorStop(1, isType2 ? '#4a148c' : '#1a0533');
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 16, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        // Wings
        ctx.fillStyle = isType2 ? '#6a1b9a' : '#311b92';
        // Left wing
        ctx.beginPath();
        ctx.moveTo(ex + 4, cy - 2);
        ctx.quadraticCurveTo(ex - 18, cy - wingOffset - 10, ex - 12, cy + 4);
        ctx.quadraticCurveTo(ex - 5, cy + 8, ex + 8, cy + 4);
        ctx.fill();
        // Right wing
        ctx.beginPath();
        ctx.moveTo(ex + this.w - 4, cy - 2);
        ctx.quadraticCurveTo(ex + this.w + 18, cy - wingOffset - 10, ex + this.w + 12, cy + 4);
        ctx.quadraticCurveTo(ex + this.w + 5, cy + 8, ex + this.w - 8, cy + 4);
        ctx.fill();
        // Glowing eyes
        const eyeGlow = (this.shootFlash > 0) ? 1.0 : (0.7 + Math.sin(Date.now() / 200) * 0.3);
        ctx.fillStyle = (this.shootFlash > 0) ? '#fff' : `rgba(255,0,68,${eyeGlow})`;
        ctx.fillRect(cx - 6, cy - 3, 4, 3);
        ctx.fillRect(cx + 2, cy - 3, 4, 3);
        ctx.fillStyle = '#fff';
        ctx.fillRect(cx - 5, cy - 2, 2, 1);
        ctx.fillRect(cx + 3, cy - 2, 2, 1);
        // HP bar
        if (this.hp < this.maxHp) {
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(ex, this.y - 10, this.w, 4);
            const hpGrad = ctx.createLinearGradient(ex, 0, ex + this.w, 0);
            hpGrad.addColorStop(0, '#ff1744');
            hpGrad.addColorStop(1, '#ff6e40');
            ctx.fillStyle = hpGrad;
            ctx.fillRect(ex, this.y - 10, this.w * (this.hp / this.maxHp), 4);
        }
        ctx.restore();
    }
}

class MiniBoss {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.w = 64;
        this.h = 72;
        this.hp = 300 + currentLevel * 100;
        this.maxHp = this.hp;
        this.vx = -1.5;
        this.damageFlash = 0;
        this.state = 'patrol';
        this.timer = 0;
        this.active = true;
    }

    update() {
        if (this.damageFlash > 0) this.damageFlash--;

        if (this.state === 'patrol') {
            this.x += this.vx;
            this.timer++;
            if (this.timer > 120 && currentLevel >= 2) {
                this.state = 'attack';
                this.timer = 0;
            }
        } else if (this.state === 'attack') {
            const dir = player.x > this.x ? 1 : -1;
            this.x += dir * 4.5;
            this.timer++;
            if (this.timer > 50) {
                this.state = 'patrol';
                this.timer = 0;
                this.vx = dir * -1.5;
            }
        }

        // MiniBoss có thể bay/nhảy qua hố (Không bị giới hạn bởi platformAhead)
        let onPlatform = false;
        for (const p of platforms) {
            if (this.x + this.w > p.x && this.x < p.x + p.w) {
                if (this.y + this.h >= p.y && this.y + this.h <= p.y + 40) {
                    this.y = p.y - this.h;
                    onPlatform = true;
                    break;
                }
            }
        }
        if (!onPlatform) {
            // MiniBoss có trọng lực nhưng có thể "bay" nhẹ hoặc rơi chậm hơn
            this.y += 4;
            // Chặn rơi khỏi đáy map (MiniBoss có thể đứng trên Ground Y)
            if (this.y > GROUND_Y - this.h) this.y = GROUND_Y - this.h;
        }

        if (rectCollide(player, this)) playerHit(25);
    }

    draw() {
        const ex = this.x - cameraX;
        if (ex < -100 || ex > GAME_W) return;
        ctx.save();
        if (this.damageFlash > 0) ctx.filter = 'brightness(5)';
        const isAttacking = this.state === 'attack';
        // Armor body
        const bodyGrad = ctx.createLinearGradient(ex, this.y, ex, this.y + this.h);
        bodyGrad.addColorStop(0, '#37474f');
        bodyGrad.addColorStop(0.3, '#455a64');
        bodyGrad.addColorStop(1, '#263238');
        ctx.fillStyle = bodyGrad;
        ctx.fillRect(ex + 8, this.y + 20, this.w - 16, this.h - 20);
        // Shoulder pads
        ctx.fillStyle = '#546e7a';
        ctx.fillRect(ex, this.y + 18, 16, 20);
        ctx.fillRect(ex + this.w - 16, this.y + 18, 16, 20);
        ctx.fillStyle = '#b71c1c';
        ctx.fillRect(ex + 2, this.y + 20, 12, 3);
        ctx.fillRect(ex + this.w - 14, this.y + 20, 12, 3);
        // Helmet / head
        ctx.fillStyle = '#37474f';
        ctx.fillRect(ex + 12, this.y, this.w - 24, 22);
        // Oni mask
        ctx.fillStyle = '#d32f2f';
        ctx.fillRect(ex + 16, this.y + 8, this.w - 32, 14);
        // Eyes
        ctx.fillStyle = isAttacking ? '#ffea00' : '#fff';
        ctx.fillRect(ex + 18, this.y + 10, 8, 5);
        ctx.fillRect(ex + this.w - 26, this.y + 10, 8, 5);
        ctx.fillStyle = '#000';
        ctx.fillRect(ex + 20, this.y + 11, 4, 3);
        ctx.fillRect(ex + this.w - 24, this.y + 11, 4, 3);
        // Teeth
        ctx.fillStyle = '#fff';
        for (let t = 0; t < 4; t++) {
            ctx.fillRect(ex + 22 + t * 5, this.y + 18, 3, 4);
        }
        // Belt
        ctx.fillStyle = '#8d6e63';
        ctx.fillRect(ex + 8, this.y + 42, this.w - 16, 6);
        ctx.fillStyle = '#ffea00';
        ctx.fillRect(ex + this.w/2 - 4, this.y + 43, 8, 4);
        // Weapon glow when attacking
        if (isAttacking) {
            ctx.fillStyle = `rgba(255,23,68,${0.5 + Math.sin(Date.now()/60)*0.3})`;
            const dir = player.x > this.x ? 1 : -1;
            ctx.fillRect(ex + (dir > 0 ? this.w : -30), this.y + 25, 30, 6);
            ctx.fillStyle = '#fff';
            ctx.fillRect(ex + (dir > 0 ? this.w : -28), this.y + 27, 28, 2);
        }
        // HP bar with gradient
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(ex - 4, this.y - 18, this.w + 8, 8);
        ctx.strokeStyle = '#546e7a';
        ctx.strokeRect(ex - 4, this.y - 18, this.w + 8, 8);
        const hpGrad = ctx.createLinearGradient(ex, 0, ex + this.w, 0);
        hpGrad.addColorStop(0, '#00e676');
        hpGrad.addColorStop(1, '#69f0ae');
        ctx.fillStyle = hpGrad;
        ctx.fillRect(ex - 2, this.y - 16, (this.w + 4) * (this.hp / this.maxHp), 4);
        ctx.restore();
    }
}

class Boss {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.w = 120;
        this.h = 140;
        this.hp = 2500;
        this.maxHp = this.hp;
        this.vx = 0;
        this.vy = 0;
        this.damageFlash = 0;
        this.state = 'idle';
        this.timer = 0;
        this.active = true;
    }

    update() {
        if (this.damageFlash > 0) this.damageFlash--;

        this.timer++;
        if (this.state === 'idle') {
            if (this.timer > 80) {
                this.state = Math.random() < 0.6 ? 'jump' : 'shoot';
                this.timer = 0;
            }
        } else if (this.state === 'jump') {
            if (this.timer === 1) {
                this.vy = -18;
                this.vx = player.x > this.x ? 6 : -6;
            }
            this.vy += GRAVITY;
            this.x += this.vx;
            this.y += this.vy;

            if (this.y >= GROUND_Y - this.h) {
                this.y = GROUND_Y - this.h;
                this.state = 'idle';
                this.timer = 0;
                screenShake(12);
                enemyProjectiles.push(new Projectile(this.x, this.y + this.h - 20, this.x - 100, this.y + this.h - 20, 8, 20, false));
                enemyProjectiles.push(new Projectile(this.x + this.w, this.y + this.h - 20, this.x + this.w + 100, this.y + this.h - 20, 8, 20, false));
            }
        } else if (this.state === 'shoot') {
            if (this.timer % 15 === 0) {
                enemyProjectiles.push(new Projectile(this.x + this.w / 2, this.y + 40, player.x + player.w / 2, player.y + player.h / 2, 10, 15, false));
            }
            if (this.timer > 60) {
                this.state = 'idle';
                this.timer = 0;
            }
        }

        if (this.x < 0) this.x = 0;
        const lw = getCurrentLevelWidth();
        if (this.x > lw - this.w) this.x = lw - this.w;

        if (rectCollide(player, this)) playerHit(40);
    }

    draw() {
        const ex = this.x - cameraX;
        if (ex < -200 || ex > GAME_W) return;
        ctx.save();
        if (this.damageFlash > 0) ctx.filter = 'brightness(5)';
        const isJumping = this.state === 'jump';
        const isShooting = this.state === 'shoot';
        // Aura effect
        const auraAlpha = 0.15 + Math.sin(Date.now() / 200) * 0.1;
        ctx.fillStyle = `rgba(183,28,28,${auraAlpha})`;
        ctx.beginPath();
        ctx.ellipse(ex + this.w/2, this.y + this.h/2, this.w/2 + 15, this.h/2 + 15, 0, 0, Math.PI * 2);
        ctx.fill();
        // Body armor
        const bodyGrad = ctx.createLinearGradient(ex, this.y, ex, this.y + this.h);
        bodyGrad.addColorStop(0, '#1a0a0a');
        bodyGrad.addColorStop(0.4, '#b71c1c');
        bodyGrad.addColorStop(1, '#4a0000');
        ctx.fillStyle = bodyGrad;
        ctx.fillRect(ex + 15, this.y + 40, this.w - 30, this.h - 40);
        // Shoulder armor
        ctx.fillStyle = '#880e4f';
        ctx.fillRect(ex, this.y + 35, 25, 30);
        ctx.fillRect(ex + this.w - 25, this.y + 35, 25, 30);
        ctx.fillStyle = '#ffea00';
        ctx.fillRect(ex + 3, this.y + 37, 19, 3);
        ctx.fillRect(ex + this.w - 22, this.y + 37, 19, 3);
        // Helmet
        ctx.fillStyle = '#1a0a0a';
        ctx.fillRect(ex + 20, this.y, this.w - 40, 42);
        // Horns
        ctx.fillStyle = '#ffea00';
        ctx.beginPath();
        ctx.moveTo(ex + 20, this.y + 5);
        ctx.lineTo(ex + 10, this.y - 25);
        ctx.lineTo(ex + 30, this.y + 5);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(ex + this.w - 20, this.y + 5);
        ctx.lineTo(ex + this.w - 10, this.y - 25);
        ctx.lineTo(ex + this.w - 30, this.y + 5);
        ctx.fill();
        // Demon face / mask
        ctx.fillStyle = '#c62828';
        ctx.fillRect(ex + 25, this.y + 12, this.w - 50, 28);
        // Eyes (glowing)
        const eyePulse = 0.7 + Math.sin(Date.now() / 150) * 0.3;
        ctx.fillStyle = `rgba(255,234,0,${eyePulse})`;
        ctx.fillRect(ex + 30, this.y + 18, 18, 10);
        ctx.fillRect(ex + this.w - 48, this.y + 18, 18, 10);
        ctx.fillStyle = '#000';
        ctx.fillRect(ex + 35, this.y + 20, 8, 6);
        ctx.fillRect(ex + this.w - 43, this.y + 20, 8, 6);
        // Mouth
        ctx.fillStyle = '#000';
        ctx.fillRect(ex + 35, this.y + 32, this.w - 70, 6);
        ctx.fillStyle = '#fff';
        for (let t = 0; t < 6; t++) {
            ctx.fillRect(ex + 38 + t * 7, this.y + 32, 4, 6);
        }
        // Chest emblem
        ctx.fillStyle = '#ffea00';
        ctx.beginPath();
        ctx.arc(ex + this.w/2, this.y + 60, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b71c1c';
        ctx.beginPath();
        ctx.arc(ex + this.w/2, this.y + 60, 6, 0, Math.PI * 2);
        ctx.fill();
        // Shooting effect
        if (isShooting) {
            ctx.fillStyle = `rgba(255,23,68,${0.6 + Math.sin(Date.now()/50)*0.4})`;
            ctx.beginPath();
            ctx.arc(ex + this.w/2, this.y + 45, 15 + Math.sin(Date.now()/80)*5, 0, Math.PI * 2);
            ctx.fill();
        }
        // HP bar
        const hpW = this.w + 20;
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(ex - 10, this.y - 30, hpW, 10);
        ctx.strokeStyle = '#ffea00';
        ctx.lineWidth = 1;
        ctx.strokeRect(ex - 10, this.y - 30, hpW, 10);
        const hpGrad = ctx.createLinearGradient(ex, 0, ex + hpW, 0);
        hpGrad.addColorStop(0, '#ff1744');
        hpGrad.addColorStop(0.5, '#ff5252');
        hpGrad.addColorStop(1, '#ff8a80');
        ctx.fillStyle = hpGrad;
        ctx.fillRect(ex - 8, this.y - 28, (hpW - 4) * (this.hp / this.maxHp), 6);
        // Boss name
        ctx.fillStyle = '#ffea00';
        ctx.font = '8px "Press Start 2P"';
        ctx.textAlign = 'center';
        ctx.fillText('鬼将軍', ex + this.w/2, this.y - 35);
        ctx.restore();
    }
}

// Hàm quản lý tất cả entity mới
function updateEntities() {
    traps.forEach(t => {
        if (t.update) t.update();
    });
    flyingEnemies.forEach(e => e.update());
    if (typeof miniBosses !== 'undefined') miniBosses.forEach(m => m.update());
    if (typeof boss !== 'undefined' && boss && boss.active) boss.update();

    playerProjectiles.forEach(p => p.update());

    // === FIX: Player projectiles hit enemies ===
    if (playerProjectiles.length > 0 && Math.random() < 0.01) {
        console.log(`DEBUG: Projectiles: ${playerProjectiles.length}, Enemies: ${enemies.length}, Flying: ${flyingEnemies.length}`);
    }

    for (let pi = playerProjectiles.length - 1; pi >= 0; pi--) {
        const proj = playerProjectiles[pi];
        if (!proj.active) continue;

        // Hit normal enemies
        for (let ei = enemies.length - 1; ei >= 0; ei--) {
            if (rectCollide(proj, enemies[ei])) {
                console.log("HIT DETECTED: Normal Enemy", ei);
                enemies[ei].hp -= proj.damage;
                enemies[ei].flash = 5;
                spawnParticles(enemies[ei].x + 16, enemies[ei].y + 20, '#00e5ff', 8);
                playSound('hit');
                proj.active = false;
                if (enemies[ei].hp <= 0) {
                    checkEnemyDrop(enemies[ei].x, enemies[ei].y);
                    spawnParticles(enemies[ei].x + 16, enemies[ei].y + 20, enemies[ei].color, 15);
                    enemies.splice(ei, 1);
                    totalKills++;
                }
                break;
            }
        }
        if (!proj.active) continue;

        // Hit flying enemies
        for (let fi = flyingEnemies.length - 1; fi >= 0; fi--) {
            if (rectCollide(proj, flyingEnemies[fi])) {
                flyingEnemies[fi].hp -= proj.damage;
                flyingEnemies[fi].flash = 5;
                spawnParticles(flyingEnemies[fi].x + 16, flyingEnemies[fi].y + 10, '#00e5ff', 8);
                playSound('hit');
                proj.active = false;
                break;
            }
        }
        if (!proj.active) continue;

        // Hit mini bosses
        if (typeof miniBosses !== 'undefined') {
            for (const mb of miniBosses) {
                if (rectCollide(proj, mb)) {
                    mb.hp -= proj.damage;
                    mb.damageFlash = 8;
                    spawnParticles(mb.x + 32, mb.y + 36, '#00e5ff', 8);
                    playSound('hit');
                    proj.active = false;
                    break;
                }
            }
        }
        if (!proj.active) continue;

        // Hit boss
        if (boss && boss.active) {
            if (rectCollide(proj, boss)) {
                boss.hp -= proj.damage;
                boss.damageFlash = 8;
                spawnParticles(boss.x + 60, boss.y + 70, '#00e5ff', 10);
                playSound('hit');
                proj.active = false;
            }
        }
    }

    playerProjectiles = playerProjectiles.filter(p => p.active);

    enemyProjectiles.forEach(p => p.update());
    enemyProjectiles = enemyProjectiles.filter(p => p.active);

    flyingEnemies.forEach(e => {
        if (e.hp <= 0 && e.active) {
            e.active = false;
            totalKills++;
            checkEnemyDrop(e.x, e.y);
            spawnParticles(e.x + e.w / 2, e.y + e.h / 2, e.color, 15);
        }
    });
    flyingEnemies = flyingEnemies.filter(e => e.active);

    if (typeof miniBosses !== 'undefined') {
        miniBosses.forEach(m => {
            if (m.hp <= 0 && m.active) {
                m.active = false;
                totalKills++;
                spawnGoldItem(m.x, m.y, 500);
                spawnParticles(m.x + m.w / 2, m.y + m.h / 2, '#ff5722', 20);
            }
        });
        miniBosses = miniBosses.filter(m => m.active);
    }

    if (typeof boss !== 'undefined' && boss && boss.active && boss.hp <= 0) {
        boss.active = false;
        bossDefeated = true;
        totalKills++;
        spawnGoldItem(boss.x + boss.w / 2, boss.y + boss.h / 2, 1000);
        spawnParticles(boss.x + boss.w / 2, boss.y + boss.h / 2, '#b71c1c', 40);
    }
}

function drawEntities() {
    traps.forEach(t => t.draw());
    flyingEnemies.forEach(e => e.draw());
    if (typeof miniBosses !== 'undefined') miniBosses.forEach(m => m.draw());
    if (typeof boss !== 'undefined' && boss && boss.active) boss.draw();

    playerProjectiles.forEach(p => p.draw());
    enemyProjectiles.forEach(p => p.draw());
}
