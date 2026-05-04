/* =============================================
   BULLET.JS — O'qlar va to'qnashuv logikasi  (v3)
   =============================================
   Barcha koordinatalar PIKSEL da saqlanadi.
   Grid koordinatasi faqat tile tekshiruvida
   ishlatiladi. Bu aralash col/row + piksel
   chalkashtiruvini butunlay yo'q qiladi.
   ============================================= */

const BulletManager = (function () {
    'use strict';

    /** @type {Bullet[]} */
    let bullets = [];

    const BULLET_SPEED_CELLS = 12; // katak/sekund
    const BULLET_SIZE_RATIO = 0.18;

    // ------------------------------------------
    class Bullet {
        /**
         * @param {number} px   — boshlang'ich piksel X (barrel uchi)
         * @param {number} py   — boshlang'ich piksel Y (barrel uchi)
         * @param {string} dir  — 'up'|'down'|'left'|'right'
         * @param {string} owner
         * @param {number} cellSize
         */
        constructor(px, py, dir, owner, cellSize) {
            this.x = px;
            this.y = py;
            this.dir = dir;
            this.owner = owner;
            this.cellSize = cellSize;
            this.speed = BULLET_SPEED_CELLS * cellSize; // piksel/sekund
            this.halfSize = cellSize * BULLET_SIZE_RATIO;
            this.alive = true;

            this.vx = 0;
            this.vy = 0;
            switch (dir) {
                case 'up': this.vy = -1; break;
                case 'down': this.vy = 1; break;
                case 'left': this.vx = -1; break;
                case 'right': this.vx = 1; break;
            }
        }

        update(dt) {
            if (!this.alive) return;

            this.x += this.vx * this.speed * dt;
            this.y += this.vy * this.speed * dt;

            const cs = this.cellSize;
            const maxX = GameMap.COLS * cs;
            const maxY = GameMap.ROWS * cs;

            // Ekran chegarasi
            if (this.x < 0 || this.x >= maxX ||
                this.y < 0 || this.y >= maxY) {
                this.alive = false;
                return;
            }

            // Tile to'qnashuvini pikseldan grid ga o'tkazib tekshir
            const gc = Math.floor(this.x / cs);
            const gr = Math.floor(this.y / cs);
            this._checkTile(gc, gr);
        }

        _checkTile(gc, gr) {
            const result = GameMap.checkBulletCollision(gc, gr);
            if (!result.pass) {
                this.alive = false;
                if (result.destructible) {
                    GameMap.setTile(gc, gr, GameMap.TILE.EMPTY);
                    AudioController.play('explosion', 0.3);
                    if (result.tileType === GameMap.TILE.BASE) {
                        GameState.onBaseDestroyed();
                    }
                } else {
                    AudioController.play('hit_wall', 0.5);
                }
            }
        }

        render(ctx) {
            if (!this.alive) return;
            const h = this.halfSize;
            const img = AssetManager.getImage('bullet', this.cellSize);
            ctx.drawImage(img, this.x - h, this.y - h, h * 2, h * 2);
        }
    }

    // ------------------------------------------
    // AABB hit tekshiruvi — to'liq piksel asosida
    // ------------------------------------------
    /**
     * O'q (markaz x,y) vs tank (yuqori-chap col,row → pikselga o'giriladi).
     * Tank AABB: [tx, ty, tx+cs, ty+cs], margin bilan kichraytiriladi.
     */
    function _bulletHitsTank(bullet, tankCol, tankRow) {
        if (!bullet.alive) return false;

        const cs = bullet.cellSize;
        const margin = cs * 0.1; // tank chekkasidan biroz ichkari

        const tLeft = tankCol * cs + margin;
        const tRight = tankCol * cs + cs - margin;
        const tTop = tankRow * cs + margin;
        const tBottom = tankRow * cs + cs - margin;

        return (
            bullet.x >= tLeft &&
            bullet.x <= tRight &&
            bullet.y >= tTop &&
            bullet.y <= tBottom
        );
    }

    // ------------------------------------------
    // PUBLIC API
    // ------------------------------------------

    /**
     * O'q yaratish.
     * tank.js shoot() funksiyasi bu yerga barrel uchining
     * GRID koordinatasini uzatadi — biz pikselga o'giramiz.
     *
     * @param {number} barrelCol — barrel uchi grid col (float)
     * @param {number} barrelRow — barrel uchi grid row (float)
     * @param {string} dir
     * @param {string} owner
     * @param {number} cellSize
     */
    function spawn(barrelCol, barrelRow, dir, owner, cellSize) {
        const px = barrelCol * cellSize;
        const py = barrelRow * cellSize;
        bullets.push(new Bullet(px, py, dir, owner, cellSize));
        AudioController.play('shoot', 0.4);
    }

    function updateAll(dt) {
        for (let i = bullets.length - 1; i >= 0; i--) {
            bullets[i].update(dt);
            if (!bullets[i].alive) bullets.splice(i, 1);
        }
    }

    function renderAll(ctx) {
        bullets.forEach(b => b.render(ctx));
    }

    /**
     * Berilgan tank bilan to'qnashuvni tekshirish.
     *
     * @param {number} tankCol  — tank yuqori-chap grid col
     * @param {number} tankRow  — tank yuqori-chap grid row
     * @param {string} tankOwner — 'player' | 'enemy'
     * @returns {boolean}
     */
    function checkHits(tankCol, tankRow, tankOwner) {
        for (let i = bullets.length - 1; i >= 0; i--) {
            const b = bullets[i];
            if (!b.alive) continue;
            if (b.owner === tankOwner) continue; // o'z o'qi o'ziga tegmaydi

            if (_bulletHitsTank(b, tankCol, tankRow)) {
                b.alive = false;
                bullets.splice(i, 1);
                return true;
            }
        }
        return false;
    }

    function clear() { bullets = []; }
    function getCount() { return bullets.length; }
    function getCountByOwner(owner) {
        return bullets.filter(b => b.alive && b.owner === owner).length;
    }

    return { spawn, updateAll, renderAll, checkHits, clear, getCount, getCountByOwner };
})();