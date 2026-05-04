// NINJA SHADOW - GLOBAL STATE
var canvas, ctx;
var gameState = 'menu';

function setGameState(newState) {
    console.log("STATE CHANGE:", gameState, "→", newState);
    gameState = newState;
}
var gold = 0, lives = 3, totalKills = 0;
var cameraX = 0;
var godMode = false;
var audioCtx;
var keys = {};
var prevKeys = {};
var mouseX = 0;
var mouseY = 0;
var shakeIntensity = 0;
var swordWaves = [];
var gameStartTime = 0;

// Sprite Globals
var SPRITE_CONFIG = {};
var sprites = {};
var spritesReady = {};

// Background Images
var backgroundImages = {};

const MAX_LEVEL = 5;
var currentLevel = 1;
var platforms = [];

// Base game constants
const GAME_W = 960;
const GAME_H = 540;
const GRAVITY = 0.6;
const GROUND_Y = GAME_H - 60;

// Player movement constants (THIẾU - gây lỗi ReferenceError)
const PLAYER_SPEED = 5;
const JUMP_FORCE = -13;
const DASH_SPEED = 12;

// Boss/MiniBoss stubs (dùng bởi weapon.js)
var miniBosses = [];
var boss = null;
var bossDefeated = false;
var lastShot = 0;
var bombCount = 0;


// Level Data
const LEVEL_CONFIGS = {
    1: { 
        name: "LÀNG NINJA (SAIYAN)", 
        width: 3000, 
        enemyCount: 8,
        bgImage: 'assets/saiyan_village.png',
        bg: '#0d0d2b',
        spawnRates: { grunt: 1.0 } // Chi co grunt o level 1
    },
    2: { 
        name: "RỪNG TRE (BAMBOO)", 
        width: 4000, 
        enemyCount: 12,
        bgImage: 'assets/bamboo_valley.png',
        bg: '#1a2a0a',
        spawnRates: { grunt: 0.6, shuriken: 0.3, fast: 0.1 }
    },
    3: { 
        name: "VỰC THẲM (KAKAROT)", 
        width: 4500, 
        enemyCount: 15,
        bgImage: 'assets/kakarot_cliff.png',
        bg: '#0a1a2a',
        spawnRates: { grunt: 0.5, shuriken: 0.3, tank: 0.2 }
    },
    4: { 
        name: "ĐỒI HOANG (BARREN)", 
        width: 5000, 
        enemyCount: 20,
        bgImage: 'assets/barren_hill.png',
        bg: '#0f0c29',
        spawnRates: { grunt: 0.4, shuriken: 0.3, fast: 0.2, tank: 0.1 }
    },
    5: { 
        name: "LẦU ĐÀI ÂM PHỦ", 
        width: 6000, 
        enemyCount: 25,
        bgImage: 'assets/kakarot_cliff.png',  // Dung tam kakarot hoac barren
        bg: '#1a0a2e',
        spawnRates: { grunt: 0.3, shuriken: 0.3, fast: 0.2, tank: 0.2 }
    }
};

// ===== SAVE SYSTEM (localStorage) =====
const SAVE_KEY = 'ninja_shadow_save';

function saveGame() {
    const saveData = {
        level: currentLevel,
        gold: gold,
        kills: totalKills,
        upgrades: {
            damage: player.damageMult || 1,
            hp: player.maxHp || 100,
            speed: player.speedBonus || 0,
            cdRed: player.cdReduction || 0
        }
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
    console.log("Game Saved.");
}

function loadGame() {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    try {
        const data = JSON.parse(raw);
        currentLevel = data.level;
        gold = data.gold;
        totalKills = data.kills;
        // Apply upgrades to player
        if (player) {
            player.damageMult = data.upgrades.damage;
            player.maxHp = data.upgrades.hp;
            player.hp = player.maxHp;
            player.speedBonus = data.upgrades.speed;
            player.cdReduction = data.upgrades.cdRed;
        }
        return true;
    } catch (e) { return false; }
}

// ===== LEVEL THEME COLORS =====
const LEVEL_THEMES = {
    1: { ground: '#2d1b4e', groundTop: '#8e44ad', plat: '#4a2d6b', platTop: '#bb6bd9', stroke: '#9b59b6', particle: 'rgba(187,107,217,0.15)' },
    2: { ground: '#1a3a1a', groundTop: '#4caf50', plat: '#2d5a2d', platTop: '#66bb6a', stroke: '#388e3c', particle: 'rgba(76,175,80,0.12)' },
    3: { ground: '#1a2a3a', groundTop: '#0097a7', plat: '#1e3d5a', platTop: '#00bcd4', stroke: '#00838f', particle: 'rgba(0,188,212,0.15)' },
    4: { ground: '#2a3040', groundTop: '#90a4ae', plat: '#3d4a5a', platTop: '#b0bec5', stroke: '#78909c', particle: 'rgba(176,190,197,0.12)' },
    5: { ground: '#2a0a1e', groundTop: '#c62828', plat: '#3d1028', platTop: '#e53935', stroke: '#b71c1c', particle: 'rgba(229,57,53,0.15)' }
};

// ===== LEVEL GENERATION =====
function generatePlatforms() {
    platforms.length = 0;
    traps.length = 0;
    const cfg = getCurrentLevelConfig();
    const lw = cfg.width;
    const lvl = currentLevel;

    // Nền xuất phát an toàn (1000px đầu tiên)
    platforms.push({ x: 0, y: GROUND_Y, w: 1000, h: 60, type: 'ground' });
    let currentX = 1000;

    // Sinh các phân đoạn địa hình phức tạp
    while (currentX < lw - 400) {
        const pattern = Math.random();
        
        if (pattern < 0.3) {
            // Cấu trúc "Broken Bridge" (Cầu gãy)
            let bridgeX = currentX;
            for (let b = 0; b < 3; b++) {
                const bw = 80 + Math.random() * 60;
                platforms.push({ x: bridgeX, y: GROUND_Y - 40 - Math.random() * 40, w: bw, h: 20, type: 'platform' });
                bridgeX += bw + 100 + Math.random() * 50;
            }
            currentX = bridgeX;
        } else if (pattern < 0.6) {
            // Cấu trúc "Vertical Parkour" (Leo trèo)
            let parkourX = currentX;
            let lastY = GROUND_Y;
            for (let p = 0; p < 4; p++) {
                const nextY = lastY - 80 - Math.random() * 60;
                platforms.push({ x: parkourX, y: nextY, w: 100, h: 20, type: 'platform' });
                if (Math.random() < 0.4) traps.push(new FallingSpike(parkourX + 40, nextY + 20));
                parkourX += 150 + Math.random() * 50;
                lastY = nextY;
            }
            // Ground underneath with lava/spikes feel (using traps)
            platforms.push({ x: currentX, y: GROUND_Y, w: parkourX - currentX, h: 60, type: 'ground' });
            for(let tx = currentX; tx < parkourX; tx += 120) {
                if (Math.random() < 0.5) traps.push(new Trap(tx, GROUND_Y + 40));
            }
            currentX = parkourX + 150;
        } else {
            // Cấu trúc "Dangerous Corridor" (Hành lang cạm bẫy)
            let segW = 400 + Math.random() * 400;
            platforms.push({ x: currentX, y: GROUND_Y, w: segW, h: 60, type: 'ground' });
            // Add traps on the ground
            for(let tx = currentX + 100; tx < currentX + segW - 100; tx += 150) {
                traps.push(new Trap(tx, GROUND_Y + 40));
            }
            // Small ledges above
            platforms.push({ x: currentX + 100, y: GROUND_Y - 150, w: 100, h: 20, type: 'platform' });
            platforms.push({ x: currentX + 300, y: GROUND_Y - 220, w: 100, h: 20, type: 'platform' });
            currentX += segW + 120 + Math.random() * 80; // Gap
        }
    }

    // Nền kết thúc (vùng Boss/Portal)
    platforms.push({ x: lw - 1000, y: GROUND_Y, w: 1000, h: 60, type: 'ground' });
}

function drawEntities() {
    traps.forEach(t => { if (t.draw) t.draw(); });
    flyingEnemies.forEach(e => e.draw());
}

function getCurrentLevelConfig() { return LEVEL_CONFIGS[currentLevel] || LEVEL_CONFIGS[1]; }
function getCurrentLevelWidth() { return getCurrentLevelConfig().width; }

// ===== DRAWING =====
function drawBackground() {
    const cfg = getCurrentLevelConfig();

    if (cfg.bgImage && backgroundImages[cfg.bgImage]) {
        const img = backgroundImages[cfg.bgImage];
        const parallaxX = cameraX * 0.3;
        const offsetX = -(parallaxX % GAME_W);
        for (let t = 0; t <= 2; t++) {
            ctx.drawImage(img, offsetX + t * GAME_W, 0, GAME_W, GAME_H);
        }
    } else {
        const grad = ctx.createLinearGradient(0, 0, 0, GAME_H);
        grad.addColorStop(0, cfg.bg);
        grad.addColorStop(1, '#000');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, GAME_W, GAME_H);
    }

    // Atmospheric particles per level
    const theme = LEVEL_THEMES[currentLevel] || LEVEL_THEMES[1];
    ctx.fillStyle = theme.particle;
    for (let i = 0; i < 60; i++) {
        const x = ((i * 137 + cameraX * 0.1) % GAME_W + GAME_W) % GAME_W;
        const y = ((i * 73 + Date.now() * 0.01 * (i % 3 + 1)) % GAME_H + GAME_H) % GAME_H;
        const s = 1 + (i % 3);
        ctx.fillRect(x, y, s, s);
    }
}

function loadBackgroundImages() {
    for (let level = 1; level <= MAX_LEVEL; level++) {
        const cfg = LEVEL_CONFIGS[level];
        if (cfg.bgImage) {
            const img = new Image();
            img.src = cfg.bgImage;
            img.onload = () => {
                backgroundImages[cfg.bgImage] = img;
                console.log("Background loaded:", cfg.bgImage);
            };
            img.onerror = () => console.warn("Failed to load background:", cfg.bgImage);
        }
    }
}

function updatePlatforms() {
    // Reserved for moving platforms
}

function drawPlatforms() {
    const theme = LEVEL_THEMES[currentLevel] || LEVEL_THEMES[1];
    const tsReady = spritesReady['tileset'];
    const tsImg = sprites['tileset'];

    ctx.save();
    for (const p of platforms) {
        const px = p.x - cameraX;
        if (px + p.w < 0 || px > GAME_W) continue;

        if (tsReady && tsImg) {
            const tw = 32;
            for (let x = 0; x < p.w; x += tw) {
                const drawW = Math.min(tw, p.w - x);
                // Chọn tile dựa trên type và level
                let tx = 0, ty = 0;
                if (p.type === 'ground') {
                    tx = 0; ty = (currentLevel % 3) * tw; // Làng gỗ, Đá, hoặc Tre
                } else {
                    tx = tw; ty = 3 * tw; // Ledges cỏ/rêu cho platform nổi
                }
                ctx.drawImage(tsImg, tx, ty, drawW, tw, px + x, p.y, drawW, p.h);
            }
        } else {
            // Themed platform drawing
            if (p.type === 'ground') {
                ctx.fillStyle = theme.ground;
                ctx.fillRect(px, p.y, p.w, p.h);
                // Top edge highlight
                ctx.fillStyle = theme.groundTop;
                ctx.fillRect(px, p.y, p.w, 4);
                // Subtle texture lines
                ctx.strokeStyle = 'rgba(255,255,255,0.05)';
                for (let tx = 0; tx < p.w; tx += 32) {
                    ctx.beginPath();
                    ctx.moveTo(px + tx, p.y + 4);
                    ctx.lineTo(px + tx, p.y + p.h);
                    ctx.stroke();
                }
            } else {
                // Floating platform
                ctx.fillStyle = theme.plat;
                ctx.fillRect(px, p.y, p.w, p.h);
                ctx.fillStyle = theme.platTop;
                ctx.fillRect(px, p.y, p.w, 3);
                ctx.strokeStyle = theme.stroke;
                ctx.strokeRect(px, p.y, p.w, p.h);
            }
        }
    }
    ctx.restore();
}
