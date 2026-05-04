/* =============================================
   TANK.JS — Tank harakati va logika
   =============================================
   PlayerTank va EnemyTank classlari.
   Tanklar grid bo'ylab yuradi, o'q otadi,
   va to'qnashuvlarni grid-based tekshiradi.

   TUZATISHLAR (v2):
   1. _canMoveTo() — margin logikasi to'g'irlandi,
      tank body 0.9×0.9 katakni egallab, to'rtta
      burchak to'g'ri tekshiriladi.
   2. isSolid() — alohida helper funksiya qo'shildi.
   3. shoot() — barrel offseti yo'nalishga qarab
      aniq hisoblanadi (tank markazidan + barrel uzunligi).
   ============================================= */

const TankModule = (function () {
    'use strict';

    // ------------------------------------------
    // TANK KONSTANTALARI
    // ------------------------------------------
    const PLAYER_SPEED = 3;     // katak/sekund
    const ENEMY_SPEED = 1.8;   // katak/sekund
    const SHOOT_COOLDOWN = 0.4; // sekund
    const ENEMY_SHOOT_COOLDOWN = 1.5;
    const MAX_PLAYER_BULLETS = 2;
    const MAX_ENEMY_BULLETS = 1;
    const ENEMY_DIR_CHANGE_INTERVAL = 2.0; // sekund

    /**
     * Berilgan grid katagi solid (o'tib bo'lmaydigan) ekanligini tekshiradi.
     * Bu funksiya GameMap.isPassable() ni wrap qilib, chegaradan tashqarini
     * avtomatik ravishda "solid" deb hisoblaydi.
     *
     * @param {number} col — float grid ustun
     * @param {number} row — float grid qator
     * @returns {boolean} — true: o'tib bo'lmaydi, false: o'tish mumkin
     */
    function isSolid(col, row) {
        // Xarita tashqarisida — har doim solid
        if (col < 0 || col >= GameMap.COLS || row < 0 || row >= GameMap.ROWS) {
            return true;
        }
        // GameMap.isPassable grid integer koordinata qabul qiladi
        return !GameMap.isPassable(Math.floor(col), Math.floor(row));
    }

    // ------------------------------------------
    // BASE TANK CLASS
    // ------------------------------------------
    class Tank {
        /**
         * @param {number} col — boshlang'ich grid ustun
         * @param {number} row — boshlang'ich grid qator
         * @param {string} direction — boshlang'ich yo'nalish
         * @param {string} owner — 'player' | 'enemy'
         * @param {number} cellSize
         */
        constructor(col, row, direction, owner, cellSize) {
            this.col = col;
            this.row = row;
            this.direction = direction;
            this.owner = owner;
            this.cellSize = cellSize;
            this.alive = true;
            this.speed = owner === 'player' ? PLAYER_SPEED : ENEMY_SPEED;
            this.shootCooldown = 0;
            this.maxBullets = owner === 'player' ? MAX_PLAYER_BULLETS : MAX_ENEMY_BULLETS;

            // Animatsiya uchun
            this.moveAnimTimer = 0;

            // Shield (player uchun respawn paytida)
            this.shieldTimer = 0;

            // Explosion animatsiya
            this.exploding = false;
            this.explosionTimer = 0;
            this.explosionDuration = 0.5;
        }

        /**
         * Tankni berilgan yo'nalishda harakatlantirishga urinish.
         *
         * TUZATISH: Avvalgi kodda newCol/newRow tank yuqori-chap burchagini
         * ifodalardi, lekin _canMoveTo() ichida `col + 1` bilan hisoblash
         * grid chegarasidan tashqariga chiqib, noto'g'ri o'tkazib yuborardi.
         * Endi tank markazidan hisoblash o'rniga, tank body ning haqiqiy
         * to'rtta burchagi aniq tekshiriladi.
         *
         * @param {string} dir — 'up'|'down'|'left'|'right'
         * @param {number} dt — delta vaqt
         * @param {Tank[]} otherTanks — boshqa tanklar (to'qnashuv uchun)
         * @returns {boolean} — harakat muvaffaqiyatli bo'ldimi
         */
        move(dir, dt, otherTanks = []) {
            if (!this.alive || this.exploding) return false;

            this.direction = dir;

            let newCol = this.col;
            let newRow = this.row;
            const step = this.speed * dt;

            switch (dir) {
                case 'up': newRow -= step; break;
                case 'down': newRow += step; break;
                case 'left': newCol -= step; break;
                case 'right': newCol += step; break;
            }

            // 1) Tile to'qnashuv
            if (!this._canMoveTo(newCol, newRow)) {
                this._snapToGrid(dir);
                return false;
            }

            // 2) Tank-tank to'qnashuv — AABB overlap tekshiruvi
            //    Tank body: 0.8×0.8 katak (markazdan ±0.4)
            const HALF = 0.4;
            const nCx = newCol + 0.5;
            const nCy = newRow + 0.5;

            for (const other of otherTanks) {
                if (other === this || !other.alive || other.exploding) continue;

                const oCx = other.col + 0.5;
                const oCy = other.row + 0.5;

                // AABB overlap: ikkala o'q bo'yicha ajralish < 2*HALF = 0.8
                const overlapX = Math.abs(nCx - oCx);
                const overlapY = Math.abs(nCy - oCy);
                const minDist = HALF * 2; // 0.8

                if (overlapX < minDist && overlapY < minDist) {
                    // Harakat qilmay snap
                    this._snapToGrid(dir);

                    // Agar hozirgi pozitsiyada ham overlap bo'lsa — itarib chiqar
                    const curCx = this.col + 0.5;
                    const curCy = this.row + 0.5;
                    const curOX = Math.abs(curCx - oCx);
                    const curOY = Math.abs(curCy - oCy);
                    if (curOX < minDist && curOY < minDist) {
                        this._pushApart(other, minDist);
                    }

                    return false;
                }
            }

            this.col = newCol;
            this.row = newRow;
            this.moveAnimTimer += dt;
            return true;
        }

        /**
         * Ikkita tank overlap bo'lsa ularni minimal masofaga itarish.
         * Harakat yo'nalishi bo'yicha pushback qilinadi.
         */
        _pushApart(other, minDist) {
            const cx = this.col + 0.5;
            const cy = this.row + 0.5;
            const ox = other.col + 0.5;
            const oy = other.row + 0.5;

            const dx = cx - ox;
            const dy = cy - oy;

            // Qaysi o'qda overlap kattaroq — shu tomonga itarish
            if (Math.abs(dx) >= Math.abs(dy)) {
                // Gorizontal ajratish
                const push = (minDist - Math.abs(dx)) / 2 + 0.01;
                if (dx >= 0) {
                    this.col += push;
                    other.col -= push;
                } else {
                    this.col -= push;
                    other.col += push;
                }
            } else {
                // Vertikal ajratish
                const push = (minDist - Math.abs(dy)) / 2 + 0.01;
                if (dy >= 0) {
                    this.row += push;
                    other.row -= push;
                } else {
                    this.row -= push;
                    other.row += push;
                }
            }

            // Xarita chegarasidan chiqib ketmasin
            this.col = Math.max(0, Math.min(GameMap.COLS - 1, this.col));
            this.row = Math.max(0, Math.min(GameMap.ROWS - 1, this.row));
            other.col = Math.max(0, Math.min(GameMap.COLS - 1, other.col));
            other.row = Math.max(0, Math.min(GameMap.ROWS - 1, other.row));
        }

        /**
         * Berilgan grid pozitsiyaga o'tish mumkinmi tekshirish.
         *
         * TUZATISH: Avvalgi kodda `col + margin` va `col + 1 - margin`
         * ishlatilgan edi. Bu xato — tank 1×1 grid katak egallaydi,
         * ya'ni (col, row) → (col+1, row+1) oralig'i. Lekin margin
         * 0.05 bo'lganida ba'zan burchaklar noto'g'ri katak ga tushib,
         * solid tileni o'tkazib yuborardi.
         *
         * Yangi yondashuv: tank body 0.8×0.8 katak egallaydi (markazga
         * nisbatan ±0.4), ya'ni tile chegaralaridan 0.1 bo'sh joy qoladi.
         * Bu "sliding" effektini ham ta'minlaydi.
         *
         * @param {number} col — yangi grid ustun (float)
         * @param {number} row — yangi grid qator (float)
         * @returns {boolean} — o'tish mumkinmi
         */
        _canMoveTo(col, row) {
            // Tank body: markazdan ±0.4 (0.8×0.8 katak)
            const BODY_HALF = 0.4;
            const cx = col + 0.5; // tank markazi
            const cy = row + 0.5;

            // To'rtta burchak koordinatalari
            const corners = [
                { c: cx - BODY_HALF, r: cy - BODY_HALF }, // yuqori-chap
                { c: cx + BODY_HALF, r: cy - BODY_HALF }, // yuqori-o'ng
                { c: cx - BODY_HALF, r: cy + BODY_HALF }, // quyi-chap
                { c: cx + BODY_HALF, r: cy + BODY_HALF }, // quyi-o'ng
            ];

            for (const corner of corners) {
                if (isSolid(corner.c, corner.r)) {
                    return false;
                }
            }
            return true;
        }

        /**
         * Tankni eng yaqin grid pozitsiyaga "snap" qilish.
         * Yo'nalishga qarab faqat tegishli o'qni snap qilamiz —
         * bu harakatni tekis va natural qiladi ("sliding" effect).
         *
         * TUZATISH: Avvalgi kodda ikki o'qda ham snap qilinardi,
         * bu esa harakatni "qotib qolish" effektiga olib kelardi.
         *
         * @param {string} dir — harakat yo'nalishi
         */
        _snapToGrid(dir) {
            if (dir === 'up' || dir === 'down') {
                // Vertikal harakat — row snap, col tekis
                this.row = Math.round(this.row * 2) / 2;
            } else {
                // Gorizontal harakat — col snap, row tekis
                this.col = Math.round(this.col * 2) / 2;
            }
        }

        /**
         * O'q otish.
         *
         * TUZATISH: Avvalgi kodda centerCol = this.col + 0.5 hisoblanib,
         * BulletManager.spawn() ga yuborilardi. Lekin spawn() ichida
         * yana ±0.5 offset qo'shilardi — natijada ikki marta offset
         * qo'llanib, o'q notug'ri joydan chiqardi.
         *
         * Yangi yondashuv: tank markazini (col + 0.5, row + 0.5) hisoblab,
         * barrel uchini faqat shu yerda aniqlaymiz. BulletManager.spawn()
         * ga tayyor barrel koordinatasini uzatamiz — spawn() ichida
         * qo'shimcha offset bo'lmaydi.
         *
         * Barrel uzunligi: tank o'lchamining 0.5 katagi (barrel uchi
         * tank chegarasida bo'lishi uchun).
         *
         * @returns {boolean} — o'q otildi-mi
         */
        shoot() {
            if (!this.alive || this.exploding) return false;
            if (this.shootCooldown > 0) return false;

            // Tank markazi
            const cx = this.col + 0.5;
            const cy = this.row + 0.5;

            // Barrel uchi: yo'nalishga qarab aniq offset
            // 0.5 = tank radius (1 katak / 2), ya'ni barrel uchi
            // tank chegarasiga to'g'ri to'g'ri chiqadi
            const BARREL_LENGTH = 0.55; // biroz tashqarida bo'lishi uchun
            let barrelCol = cx;
            let barrelRow = cy;

            switch (this.direction) {
                case 'up': barrelRow = cy - BARREL_LENGTH; break;
                case 'down': barrelRow = cy + BARREL_LENGTH; break;
                case 'left': barrelCol = cx - BARREL_LENGTH; break;
                case 'right': barrelCol = cx + BARREL_LENGTH; break;
            }

            // BulletManager.spawn() ga barrel uchini uzatamiz
            // (spawn() ichida qo'shimcha offset yo'q)
            BulletManager.spawn(barrelCol, barrelRow, this.direction, this.owner, this.cellSize);
            this.shootCooldown = this.owner === 'player' ? SHOOT_COOLDOWN : ENEMY_SHOOT_COOLDOWN;

            return true;
        }

        /**
         * Tankni yangilash (cooldown, shield, explosion).
         * @param {number} dt
         */
        update(dt) {
            if (this.shootCooldown > 0) {
                this.shootCooldown -= dt;
            }
            if (this.shieldTimer > 0) {
                this.shieldTimer -= dt;
            }
            if (this.exploding) {
                this.explosionTimer += dt;
                if (this.explosionTimer >= this.explosionDuration) {
                    this.exploding = false;
                    this.alive = false;
                }
            }
        }

        /**
         * Tankni portlatish (yo'q qilish).
         */
        destroy() {
            if (this.shieldTimer > 0) return;
            this.exploding = true;
            this.explosionTimer = 0;
            AudioController.play('explosion', 0.6);
        }

        /**
         * Tankni chizish.
         * @param {CanvasRenderingContext2D} ctx
         */
        render(ctx) {
            if (!this.alive && !this.exploding) return;

            const x = this.col * this.cellSize;
            const y = this.row * this.cellSize;
            const s = this.cellSize;

            if (this.exploding) {
                const progress = this.explosionTimer / this.explosionDuration;
                const expSize = s * (1 + progress);
                const alpha = 1 - progress;
                ctx.save();
                ctx.globalAlpha = alpha;
                const expImg = AssetManager.getImage('explosion', s);
                ctx.drawImage(expImg,
                    x + s / 2 - expSize / 2,
                    y + s / 2 - expSize / 2,
                    expSize, expSize);
                ctx.restore();
                return;
            }

            // Tank rasmi — yo'nalishga qarab
            const assetKey = `tank_${this.owner}_${this.direction}`;
            const img = AssetManager.getImage(assetKey, s);
            ctx.drawImage(img, x, y, s, s);

            // Shield effekti
            if (this.shieldTimer > 0) {
                ctx.save();
                ctx.strokeStyle = 'rgba(52, 152, 219, 0.7)';
                ctx.lineWidth = 2;
                const flicker = Math.sin(performance.now() / 100) > 0;
                if (flicker) {
                    ctx.beginPath();
                    ctx.arc(x + s / 2, y + s / 2, s * 0.6, 0, Math.PI * 2);
                    ctx.stroke();
                }
                ctx.restore();
            }
        }
    }

    // ------------------------------------------
    // PLAYER TANK
    // ------------------------------------------
    class PlayerTank extends Tank {
        constructor(col, row, cellSize) {
            super(col, row, 'up', 'player', cellSize);
            this.shieldTimer = 3;
        }

        respawn(col, row) {
            this.col = col;
            this.row = row;
            this.direction = 'up';
            this.alive = true;
            this.exploding = false;
            this.explosionTimer = 0;
            this.shieldTimer = 3;
            this.shootCooldown = 0;
        }
    }

    // ------------------------------------------
    // ENEMY TANK
    // ------------------------------------------
    class EnemyTank extends Tank {
        constructor(col, row, cellSize, id = 0) {
            super(col, row, 'down', 'enemy', cellSize);
            this._id = id;
            this.aiTimer = 0;
            this.aiShootTimer = 0;
            this.dirChangeTimer = 0;
            this.currentDir = 'down';
            this.moveBlocked = false;
        }

        updateAI(dt, allTanks, playerPos) {
            if (!this.alive || this.exploding) return;

            this.dirChangeTimer += dt;
            this.aiShootTimer += dt;

            // Bloklanganda yoki vaqt to'ldirsa — yo'nalish o'zgartir
            if (this.moveBlocked || this.dirChangeTimer >= ENEMY_DIR_CHANGE_INTERVAL) {
                this.dirChangeTimer = 0;
                this.moveBlocked = false;
                this._stuckFrames = 0;

                const allDirs = ['up', 'down', 'left', 'right'];

                if (playerPos && Math.random() < 0.35) {
                    // Player tomonga, lekin joriy yo'nalishdan farqli bo'lsin
                    const towards = this._directionTowards(playerPos);
                    this.currentDir = towards;
                } else {
                    // Joriy yo'nalishni chiqarib tashlab tasodifiy tanlash
                    const otherDirs = allDirs.filter(d => d !== this.currentDir);
                    this.currentDir = otherDirs[Math.floor(Math.random() * otherDirs.length)];
                }
            }

            const moved = this.move(this.currentDir, dt, allTanks);
            if (!moved) {
                // Bir necha ketma-ket frame bloklansa — darhol o'zgartir
                this._stuckFrames = (this._stuckFrames || 0) + 1;
                if (this._stuckFrames >= 4) {
                    this.moveBlocked = true;
                }
            } else {
                this._stuckFrames = 0;
            }

            // Otish
            if (this.aiShootTimer >= ENEMY_SHOOT_COOLDOWN * (0.8 + Math.random() * 0.4)) {
                this.aiShootTimer = 0;
                this.shoot();
            }
        }

        _directionTowards(target) {
            const dx = target.col - this.col;
            const dy = target.row - this.row;
            if (Math.abs(dx) > Math.abs(dy)) {
                return dx > 0 ? 'right' : 'left';
            } else {
                return dy > 0 ? 'down' : 'up';
            }
        }
    }

    // ------------------------------------------
    // PUBLIC API
    // ------------------------------------------
    return {
        PlayerTank,
        EnemyTank,
        isSolid,          // ← yangi: tashqi modullar ham ishlatishi mumkin
        PLAYER_SPEED,
        ENEMY_SPEED,
    };
})();