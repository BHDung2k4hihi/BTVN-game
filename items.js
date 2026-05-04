// NINJA SHADOW - ITEMS & BUFFS

let droppedItems = [];
let damageBoostActive = false;
let damageBoostTimer = 0;

function spawnDroppedItem(x, y, type) {
    droppedItems.push({ x, y, w: 20, h: 20, type, vy: -5, onGround: false });
}

function checkEnemyDrop(x, y) {
    const r = Math.random();
    if (r < 0.2) spawnDroppedItem(x, y, 'heal');
    else if (r < 0.4) spawnDroppedItem(x, y, 'dmg');
    else spawnDroppedItem(x, y, 'gold');
}

function updateItems() {
    for (let i = droppedItems.length - 1; i >= 0; i--) {
        const item = droppedItems[i];
        if (!item.onGround) {
            item.vy += 0.3;
            item.y += item.vy;
            if (item.y >= GROUND_Y - item.h) { item.y = GROUND_Y - item.h; item.onGround = true; }
        }
        if (rectCollide(player, item)) {
            if (item.type === 'heal') player.hp = Math.min(100, player.hp + 20);
            else if (item.type === 'dmg') { damageBoostActive = true; damageBoostTimer = 300; }
            else if (item.type === 'gold') gold += 50;
            droppedItems.splice(i, 1);
            playSound('hit');
        }
    }
    if (damageBoostTimer > 0) {
        damageBoostTimer--;
        if (damageBoostTimer <= 0) damageBoostActive = false;
    }
}

function drawItems() {
    for (const item of droppedItems) {
        ctx.fillStyle = item.type === 'heal' ? '#00e676' : (item.type === 'dmg' ? '#ff1744' : '#ffea00');
        ctx.fillRect(item.x - cameraX, item.y, item.w, item.h);
    }
}

function resetItems() { droppedItems = []; damageBoostActive = false; damageBoostTimer = 0; }
