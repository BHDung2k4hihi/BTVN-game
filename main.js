// NINJA SHADOW - CORE GAME ENGINE
// Game Loop, Transitions, Shop, and HUD

// (Global variables are centralized in map.js)

// ===== INITIALIZATION =====
window.onload = function() {
    canvas = document.getElementById('gameCanvas');
    if (canvas) {
        ctx = canvas.getContext('2d');
        resizeCanvas();
    }

    // Dang ky va tai sprite
    registerSpriteConfigs();
    loadAllSprites();
    loadBackgroundImages();

    // Input
    window.addEventListener('keydown', e => {
        keys[e.code] = true;
        if (e.code === 'Enter') {
            console.log("ENTER PRESSED");
            if (gameState === 'menu') {
                startGame();
            } else if (gameState === 'gameover' || gameState === 'win') {
                setGameState('menu');
                showScreen('menu-screen');
            }
        }
        if (e.code === 'KeyP' && gameState === 'playing') pauseGame();
    });
    window.addEventListener('keyup', e => { keys[e.code] = false; });
    window.addEventListener('resize', resizeCanvas);
    
    window.addEventListener('mousemove', e => {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        mouseX = (e.clientX - rect.left) * scaleX;
        mouseY = (e.clientY - rect.top) * scaleY;
    });

    window.addEventListener('mousedown', e => {
        if (e.button === 0) { // Left click
            keys['Mouse0'] = true;
        }
    });

    window.addEventListener('mouseup', e => {
        if (e.button === 0) {
            keys['Mouse0'] = false;
        }
    });

    // Initial Load
    loadGame(); // Try to load from localStorage
    
    setTimeout(() => {
        document.getElementById('loading-overlay').classList.add('hidden');
    }, 800);

    gameLoop();
};

function registerSpriteConfigs() {
    // Ninja sprite sheet: 1024x1024, 5 rows with labels
    // Row 0: Idle (4 frames), Row 1: Run (8 frames), Row 2: Throw (4 frames)
    // Row 3: Melee Attack (6 frames), Row 4: Dash (4 frames)
    SPRITE_CONFIG.player = {
        src: 'assets/ninja_sprite.png',
        frameW: 128, frameH: 204,
        anims: {
            idle:   { row: 0, start: 0, count: 4 },
            run:    { row: 1, start: 0, count: 8 },
            throw:  { row: 2, start: 0, count: 4 },
            attack: { row: 3, start: 0, count: 6 },
            dash:   { row: 4, start: 0, count: 4 },
            jump:   { row: 0, start: 2, count: 1 },
            fall:   { row: 0, start: 3, count: 1 }
        }
    };
    SPRITE_CONFIG.enemies = {
        src: 'assets/enemy_spritesheet.png',
        frameW: 48, frameH: 48,
        anims: {
            grunt: { row: 0, start: 0, count: 4 },
            shuriken: { row: 1, start: 0, count: 4 },
            fast: { row: 2, start: 0, count: 4 },
            tank: { row: 3, start: 0, count: 4 }
        }
    };
    SPRITE_CONFIG.tileset = {
        src: 'assets/tileset.png',
        frameW: 32, frameH: 32
    };
}

function loadAllSprites() {
    for (const key of Object.keys(SPRITE_CONFIG)) {
        const cfg = SPRITE_CONFIG[key];
        const img = new Image();
        img.src = cfg.src;
        img.onload = () => { 
            // Remove white background for player sprite
            if (key === 'player') {
                const offCanvas = document.createElement('canvas');
                offCanvas.width = img.width;
                offCanvas.height = img.height;
                const offCtx = offCanvas.getContext('2d');
                offCtx.drawImage(img, 0, 0);
                const imageData = offCtx.getImageData(0, 0, offCanvas.width, offCanvas.height);
                const data = imageData.data;
                for (let i = 0; i < data.length; i += 4) {
                    // If pixel is white or near-white, make transparent
                    if (data[i] > 230 && data[i+1] > 230 && data[i+2] > 230) {
                        data[i+3] = 0; // Set alpha to 0
                    }
                }
                offCtx.putImageData(imageData, 0, 0);
                // Create new image from processed canvas
                const processedImg = new Image();
                processedImg.src = offCanvas.toDataURL();
                processedImg.onload = () => {
                    sprites[key] = processedImg;
                    spritesReady[key] = true;
                    console.log("Sprite Ready (processed):", key);
                };
            } else {
                sprites[key] = img; 
                spritesReady[key] = true; 
                console.log("Sprite Ready:", key);
            }
        };
        img.onerror = () => console.error("Failed to load sprite:", cfg.src);
    }
}

// ===== CORE FLOW =====
function startGame() {
    console.log("START GAME CALLED");
    try {
        initAudio();
    } catch (e) {
        console.error("Audio init error:", e);
    }
    // Neu bat dau tu menu/gameover/win, reset ve level 1 va xoa save cu
    if (gameState === 'menu' || gameState === 'gameover' || gameState === 'win') {
        currentLevel = 1;
        gold = 0;
        lives = 3;
        totalKills = 0;
        localStorage.removeItem(SAVE_KEY);
    }
    resetPlayer();
    player.hp = 100;
    player.vy = 0;
    cameraX = 0;
    
    // Clear all entity arrays directly to avoid ReferenceErrors
    if (typeof enemies !== 'undefined') enemies.length = 0;
    if (typeof swordWaves !== 'undefined') swordWaves.length = 0;
    if (typeof playerProjectiles !== 'undefined') playerProjectiles.length = 0;
    if (typeof enemyProjectiles !== 'undefined') enemyProjectiles.length = 0;
    if (typeof flyingEnemies !== 'undefined') flyingEnemies.length = 0;
    if (typeof miniBosses !== 'undefined') miniBosses.length = 0;
    if (typeof items !== 'undefined') items.length = 0;
    if (typeof traps !== 'undefined') traps.length = 0;

    boss = null;
    bossDefeated = false;
    
    generatePlatforms(); 
    spawnEnemyWave();
    
    levelStarted = true; 
    gameStartTime = Date.now();
    
    // Set state LAST to ensure gameLoop doesn't catch half-initialized data
    setGameState('playing');
    
    updateUI();
    showScreen('game-screen');
    console.log("[GAME] Stage:", currentLevel, "| Enemies:", enemies.length);
}

function levelComplete() {
    setGameState('transition');
    saveGame();
    setTimeout(() => {
        openShop();
    }, 1500);
}

function openShop() {
    if (gameState !== 'transition') return; // Chặn nhảy bậy
    setGameState('shop');
    updateShopUI();
    document.getElementById('shop-exit-btn').classList.remove('hidden');
    showScreen('shop-screen');
}

function openShopMenu() {
    setGameState('shop');
    updateShopUI();
    document.getElementById('shop-exit-btn').classList.add('hidden'); // No "Next stage" when opened from menu
    showScreen('shop-screen');
}

function nextLevel() {
    currentLevel++;
    if (currentLevel > MAX_LEVEL) {
        setGameState('win');
        showScreen('gameover-screen'); // Reusing results screen
        document.getElementById('result-title').textContent = "MISSION COMPLETE";
        document.getElementById('result-title').style.color = "#ffea00";
    } else {
        startGame();
    }
}

function pauseGame() {
    const p = document.getElementById('pause-overlay');
    if (p.classList.contains('hidden')) {
        p.classList.remove('hidden');
        setGameState('paused');
    } else {
        p.classList.add('hidden');
        setGameState('playing');
    }
}

function gameOver() {
    if (gameState !== 'playing') return; // Không cho chết khi chưa chơi
    console.log("=== GAME OVER TRIGGERED ===");
    console.log("Player Y:", player.y);
    console.log("Player HP:", player.hp);
    console.log("Lives:", lives);
    setGameState('gameover');
    document.getElementById('result-title').textContent = "MISSION FAILED";
    document.getElementById('result-title').style.color = "#ff1744";
    document.getElementById('final-gold').textContent = gold;
    document.getElementById('final-kills').textContent = totalKills;
    document.getElementById('final-waves').textContent = currentLevel;
    showScreen('gameover-screen');
}

// ===== SHOP / UPGRADES =====
const UPGRADES = {
    dmg: { name: "SHARPEN BLADE", cost: 200, icon: "⚔️", boost: 0.2 },
    hp: { name: "IRON VEST", cost: 150, icon: "🛡️", boost: 20 },
    speed: { name: "WIND BOOTS", cost: 150, icon: "👟", boost: 0.5 },
    cd: { name: "FOCUS", cost: 200, icon: "🧘", boost: 30 }
};

function buyUpgrade(type) {
    const up = UPGRADES[type];
    if (gold >= up.cost) {
        gold -= up.cost;
        if (type === 'dmg') player.damageMult += up.boost;
        else if (type === 'hp') { player.maxHp += up.boost; player.hp = player.maxHp; }
        else if (type === 'speed') player.speedBonus += up.boost;
        else if (type === 'cd') player.cdReduction += up.boost;
        
        playSound('levelup');
        updateShopUI();
        updateUI();
        saveGame();
    }
}

function checkGameOver() {
    if (gameState !== "playing") return;

    if (player.hp <= 0 || player.y > GAME_H + 100) {
        lives--;
        console.log("DIE TRIGGERED! Lives left:", lives, "HP:", player.hp, "Y:", player.y);
        
        if (lives <= 0) {
            console.log("GAME OVER: Out of lives.");
            gameOver();
        } else {
            console.log("RESPAWNING...");
            player.hp = player.maxHp;
            resetPlayer();
        }
    }
}

// ===== GAME LOOP =====
function gameLoop() {
    if (!ctx) return requestAnimationFrame(gameLoop);

    // DEBUG: Ghi log state mỗi 60 frame để không bị treo trình duyệt vì quá tải log
    if (Math.random() < 0.05) console.log("STATE:", gameState);

    if (gameState === "menu") {
        // UI Menu được xử lý qua DOM
    }
    else if (gameState === "playing") {
        updatePlayer();
        updatePlatforms();
        updateBullets();
        updateEnemies();
        updateEntities();
        updateItems();
        updateSwordWaves();
        updateCamera();
        updateUI();

        // Screen Shake decay
        if (shakeIntensity > 0) shakeIntensity *= 0.9;
        
        checkGameOver();

        render();
    }
    else if (gameState === "gameover") {
        // UI GameOver được xử lý qua DOM
    }
    else if (gameState === "shop") {
        // UI Shop được xử lý qua DOM
    }
    else if (gameState === 'transition') {
        render();
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(0, 0, GAME_W, GAME_H);
        ctx.fillStyle = '#fff';
        ctx.font = '24px "Press Start 2P"';
        ctx.textAlign = 'center';
        ctx.fillText("STAGE CLEAR!", GAME_W/2, GAME_H/2);
    }

    requestAnimationFrame(gameLoop);
}

function render() {
    ctx.save();
    if (shakeIntensity > 0.5) {
        ctx.translate((Math.random()-0.5)*shakeIntensity, (Math.random()-0.5)*shakeIntensity);
    }
    
    ctx.clearRect(0, 0, GAME_W, GAME_H);
    drawBackground();
    drawPlatforms();
    drawItems();
    drawEnemies();
    drawEntities();
    drawSwordWaves();
    drawPlayer();
    drawBullets();
    updateAndDrawParticles();
    
    ctx.restore();
}

function updateCamera() {
    const targetX = player.x - GAME_W / 3;
    const lw = getCurrentLevelWidth();
    cameraX = Math.max(0, Math.min(targetX, lw - GAME_W));
}

function screenShake(intensity) { shakeIntensity = intensity; }

// ===== SWORD WAVE (SKILL 3) =====
function spawnSwordWave(x, y, dir) {
    swordWaves.push({ x, y, vx: dir * 10, w: 40, h: 60, life: 60 });
}

function updateSwordWaves() {
    for (let i = swordWaves.length - 1; i >= 0; i--) {
        const sw = swordWaves[i];
        sw.x += sw.vx; sw.life--;
        if (sw.life <= 0) { swordWaves.splice(i, 1); continue; }
        
        // Hit detection
        for (let j = enemies.length - 1; j >= 0; j--) {
            if (rectCollide(sw, enemies[j])) {
                enemies[j].hp -= 20 * player.damageMult;
                enemies[j].flash = 5;
                spawnParticles(enemies[j].x, enemies[j].y, '#00e5ff', 5);
                if (enemies[j].hp <= 0) {
                    checkEnemyDrop(enemies[j].x, enemies[j].y);
                    enemies.splice(j, 1);
                    totalKills++;
                }
            }
        }
    }
}

function drawSwordWaves() {
    for (const sw of swordWaves) {
        ctx.fillStyle = 'rgba(0, 229, 255, 0.6)';
        ctx.beginPath();
        ctx.ellipse(sw.x - cameraX + 20, sw.y + 30, 10, 30, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(sw.x - cameraX + 18, sw.y + 10, 4, 40);
    }
}

// ===== UI HELPERS =====
function updateUI() {
    const hpBar = document.getElementById('hp-bar');
    if (hpBar) hpBar.style.width = (player.hp / player.maxHp * 100) + '%';
    
    document.getElementById('gold-display').textContent = gold;
    document.getElementById('level-display').textContent = currentLevel + " / 5";
    document.getElementById('lives-display').textContent = '❤'.repeat(Math.max(0, lives));

    updateCd('cd-skill1', player.skill1Cd, player.skill1MaxCd);
    updateCd('cd-skill2', player.skill2Cd, player.skill2MaxCd);
    updateCd('cd-skill3', player.skill3Cd, player.skill3MaxCd);
    updateCd('cd-dash', player.dashCd, player.dashMaxCd);
}

function updateCd(id, cur, max) {
    const el = document.getElementById(id);
    if (el) el.style.height = (cur / max * 100) + '%';
}

function updateShopUI() {
    document.getElementById('shop-gold').textContent = gold;
}

function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
}

function resizeCanvas() {
    const ratio = GAME_W / GAME_H;
    let w = window.innerWidth, h = window.innerHeight;
    if (w / h > ratio) w = h * ratio; else h = w / ratio;
    canvas.width = GAME_W; canvas.height = GAME_H;
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
}

function initAudio() { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
function playSound(type) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain); gain.connect(audioCtx.destination);
    const t = audioCtx.currentTime;
    if (type === 'sword') { osc.type = 'sawtooth'; osc.frequency.setValueAtTime(800, t); osc.start(); osc.stop(t+0.1); }
    else if (type === 'hit') { osc.type = 'square'; osc.frequency.setValueAtTime(150, t); osc.start(); osc.stop(t+0.1); }
    else if (type === 'levelup') { osc.type = 'sine'; osc.frequency.setValueAtTime(400, t); osc.frequency.exponentialRampToValueAtTime(800, t+0.2); osc.start(); osc.stop(t+0.2); }
}

// ===== PARTICLES =====
let particles = [];
function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
        particles.push({
            x, y, vx: (Math.random()-0.5)*8, vy: (Math.random()-0.5)*8,
            life: 30+Math.random()*20, color, size: 2+Math.random()*3
        });
    }
}
function updateAndDrawParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx; p.y += p.vy; p.life--;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        ctx.fillStyle = p.color; ctx.globalAlpha = p.life / 50;
        ctx.fillRect(p.x - cameraX, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
}

// Collision
function rectCollide(r1, r2) {
    if (!r1 || !r2) return false;
    return r1.x < r2.x + r2.w && r1.x + r1.w > r2.x && r1.y < r2.y + r2.h && r1.y + r1.h > r2.y;
}
