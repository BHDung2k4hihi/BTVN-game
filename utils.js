// ===== UTILS.JS - Ham tien ich va stub con thieu =====
// Chua cac ham bi thieu duoc goi o nhieu noi nhung chua dinh nghia
// LUU Y: bullet.js va items.js da dinh nghia cac ham quan trong,
// file nay chi chua drawSprite va cac stub HUD

// ===== KIEM TRA DROP KHI ENEMY CHET =====
// items.js bi xoa khoi load order, dinh nghia lai o day
function checkEnemyDrop(x, y) {
    var r = Math.random();
    if (r < 0.3) spawnGoldItem(x, y, 50 + Math.floor(Math.random() * 50));
}


// ===== VE SPRITE TU SPRITESHEET =====
// Tra ve true neu ve thanh cong, false neu sprite chua load (de fallback)
function drawSprite(key, anim, frame, x, y, flipH) {
    var cfg = SPRITE_CONFIG[key];
    var img = sprites[key];
    if (!cfg || !img || !spritesReady[key]) return false;

    var animDef = cfg.anims ? cfg.anims[anim] : null;
    if (!animDef) return false;

    var fw = cfg.frameW;
    var fh = cfg.frameH;
    var col = animDef.start + (Math.abs(frame) % animDef.count);
    var row = animDef.row;

    ctx.save();
    if (flipH) {
        ctx.translate(x + fw, y);
        ctx.scale(-1, 1);
        ctx.drawImage(img, col * fw, row * fh, fw, fh, 0, 0, fw, fh);
    } else {
        ctx.drawImage(img, col * fw, row * fh, fw, fh, x, y, fw, fh);
    }
    ctx.restore();
    return true;
}

// ===== HUD STUBS (khong co element tuong ung trong HTML hien tai) =====
function updateEnemyCountDisplay() {
    // Stub - khong co enemy-count element trong HUD moi
}

function updateBossHPBar() {
    // Stub - khong co boss trong cac man hien tai
}
