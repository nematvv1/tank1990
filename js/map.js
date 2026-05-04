/* =============================================
   MAP.JS — Xarita va Grid tizimi
   =============================================
   13×13 grid asosida xaritani boshqaradi.
   Har bir katak TILE_TYPES dagi qiymatlardan
   biriga ega. Xaritani chizish, tile turini
   tekshirish va to'qnashuv ma'lumotlari shu
   yerda aniqlanadi.
   ============================================= */

const GameMap = (function () {
    'use strict';

    // ------------------------------------------
    // TILE TURLARI (konstantalar)
    // ------------------------------------------
    const TILE = {
        EMPTY:  0,  // Bo'sh — tanklar yura oladi
        BRICK:  1,  // G'isht — o'q bilan parchalanadi
        STEEL:  2,  // Po'lat — o'q bilan parchalanmaydi (oddiy o'q)
        WATER:  3,  // Suv — tanklar o'ta olmaydi, o'q o'tadi
        TREES:  4,  // Daraxtlar — tanklar yura oladi, ko'rinmas
        ICE:    5,  // Muz — tanklar yura oladi (kayfiyat uchun)
        BASE:   6,  // Baza (Eagle) — himoya qilish kerak
    };

    // ------------------------------------------
    // TILE XUSUSIYATLARI
    // ------------------------------------------
    const TILE_PROPS = {
        [TILE.EMPTY]:  { solid: false, destructible: false, bulletPass: true  },
        [TILE.BRICK]:  { solid: true,  destructible: true,  bulletPass: false },
        [TILE.STEEL]:  { solid: true,  destructible: false, bulletPass: false },
        [TILE.WATER]:  { solid: true,  destructible: false, bulletPass: true  },
        [TILE.TREES]:  { solid: false, destructible: false, bulletPass: true  },
        [TILE.ICE]:    { solid: false, destructible: false, bulletPass: true  },
        [TILE.BASE]:   { solid: true,  destructible: true,  bulletPass: false },
    };

    // Grid o'lchamlari
    const COLS = 13;
    const ROWS = 13;

    /** @type {number[][]} Joriy xarita ma'lumotlari */
    let grid = [];

    /** @type {number} Har bir katak pikseldagi o'lchami */
    let cellSize = 40;

    // ------------------------------------------
    // XARITA SHABLONLARI (STAGES)
    // ------------------------------------------
    // 0 = Empty, 1 = Brick, 2 = Steel, 3 = Water,
    // 4 = Trees, 5 = Ice, 6 = Base

    const STAGES = [
        // ===== STAGE 1 =====
        [
            [0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,1,0,1,0,1,0,1,0,1,0,1,0],
            [0,1,0,1,0,1,0,1,0,1,0,1,0],
            [0,1,0,1,0,1,2,1,0,1,0,1,0],
            [0,1,0,1,0,0,0,0,0,1,0,1,0],
            [0,0,0,0,0,4,4,4,0,0,0,0,0],
            [0,0,0,0,0,4,0,4,0,0,0,0,0],
            [0,1,0,1,0,4,4,4,0,1,0,1,0],
            [0,1,0,1,0,0,0,0,0,1,0,1,0],
            [0,1,0,1,0,1,2,1,0,1,0,1,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,0,4,0,0,1,1,1,0,0,4,0,0],
            [0,0,0,0,0,1,6,1,0,0,0,0,0],
        ],
        // ===== STAGE 2 =====
        [
            [0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,2,0,1,1,0,0,0,1,1,0,2,0],
            [0,0,0,1,0,0,4,0,0,1,0,0,0],
            [0,1,0,0,0,3,3,3,0,0,0,1,0],
            [0,1,0,0,0,3,3,3,0,0,0,1,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0],
            [1,1,0,2,0,0,0,0,0,2,0,1,1],
            [0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,1,0,0,0,1,1,1,0,0,0,1,0],
            [0,1,0,0,0,0,0,0,0,0,0,1,0],
            [0,0,0,1,0,0,4,0,0,1,0,0,0],
            [0,0,4,0,0,1,1,1,0,0,4,0,0],
            [0,0,0,0,0,1,6,1,0,0,0,0,0],
        ],
        // ===== STAGE 3 =====
        [
            [0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,1,1,0,2,0,0,0,2,0,1,1,0],
            [0,1,0,0,0,0,4,0,0,0,0,1,0],
            [0,0,0,2,0,0,4,0,0,2,0,0,0],
            [0,0,0,0,0,3,0,3,0,0,0,0,0],
            [2,0,0,0,3,3,0,3,3,0,0,0,2],
            [0,0,4,0,0,0,0,0,0,0,4,0,0],
            [2,0,0,0,3,3,0,3,3,0,0,0,2],
            [0,0,0,0,0,3,0,3,0,0,0,0,0],
            [0,0,0,2,0,0,0,0,0,2,0,0,0],
            [0,1,0,0,0,0,4,0,0,0,0,1,0],
            [0,0,4,0,0,1,1,1,0,0,4,0,0],
            [0,0,0,0,0,1,6,1,0,0,0,0,0],
        ],
    ];

    // ------------------------------------------
    // PUBLIC API
    // ------------------------------------------

    /**
     * Xaritani yuklash / qayta tiklash.
     * @param {number} stageIndex — 0 dan boshlanadigan daraja indeksi
     * @param {number} cSize — katak pikseldagi o'lchami
     */
    function loadStage(stageIndex, cSize) {
        cellSize = cSize;
        const stageData = STAGES[stageIndex % STAGES.length];

        // Deep copy — asl shablonni o'zgartirmaslik uchun
        grid = stageData.map(row => [...row]);

        console.log(`[GameMap] Stage ${stageIndex + 1} yuklandi (${COLS}×${ROWS})`);
    }

    /**
     * Grid dagi katakni qaytarish.
     * @param {number} col — ustun (0..COLS-1)
     * @param {number} row — qator (0..ROWS-1)
     * @returns {number} TILE turi
     */
    function getTile(col, row) {
        if (col < 0 || col >= COLS || row < 0 || row >= ROWS) {
            return TILE.STEEL; // Xarita chegarasi = devor
        }
        return grid[row][col];
    }

    /**
     * Grid dagi katakni o'rnatish (masalan, g'isht parchalanishi).
     * @param {number} col
     * @param {number} row
     * @param {number} tileType
     */
    function setTile(col, row, tileType) {
        if (col >= 0 && col < COLS && row >= 0 && row < ROWS) {
            grid[row][col] = tileType;
        }
    }

    /**
     * Katakdan o'tish mumkinmi (tank uchun)?
     * @param {number} col
     * @param {number} row
     * @returns {boolean}
     */
    function isPassable(col, row) {
        const tile = getTile(col, row);
        return !TILE_PROPS[tile].solid;
    }

    /**
     * O'q uchun katak tekshiruvi.
     * @param {number} col
     * @param {number} row
     * @returns {{ pass: boolean, destructible: boolean, tileType: number }}
     */
    function checkBulletCollision(col, row) {
        const tile = getTile(col, row);
        const props = TILE_PROPS[tile];
        return {
            pass: props.bulletPass,
            destructible: props.destructible,
            tileType: tile,
        };
    }

    /**
     * Bazaning (Eagle) pozitsiyasini topish.
     * @returns {{ col: number, row: number } | null}
     */
    function getBasePosition() {
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (grid[r][c] === TILE.BASE) {
                    return { col: c, row: r };
                }
            }
        }
        return null;
    }

    /**
     * Xaritani Canvas ga chizish.
     * @param {CanvasRenderingContext2D} ctx
     */
    function render(ctx) {
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const tile = grid[r][c];
                const x = c * cellSize;
                const y = r * cellSize;

                if (tile === TILE.EMPTY) continue; // Bo'sh katakni chizmaymiz

                // Tile uchun mos asset kalit nomi
                const tileKeys = {
                    [TILE.BRICK]: 'tile_brick',
                    [TILE.STEEL]: 'tile_steel',
                    [TILE.WATER]: 'tile_water',
                    [TILE.TREES]: 'tile_trees',
                    [TILE.ICE]:   'tile_ice',
                    [TILE.BASE]:  'base',
                };

                const key = tileKeys[tile];
                if (key) {
                    const img = AssetManager.getImage(key, cellSize);
                    ctx.drawImage(img, x, y, cellSize, cellSize);
                }
            }
        }
    }

    /**
     * Daraxtlar qatlamini alohida chizish (tanklardan ustida ko'rinishi uchun).
     * @param {CanvasRenderingContext2D} ctx
     */
    function renderTrees(ctx) {
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (grid[r][c] === TILE.TREES) {
                    const img = AssetManager.getImage('tile_trees', cellSize);
                    ctx.drawImage(img, c * cellSize, r * cellSize, cellSize, cellSize);
                }
            }
        }
    }

    return {
        TILE,
        TILE_PROPS,
        COLS,
        ROWS,
        loadStage,
        getTile,
        setTile,
        isPassable,
        checkBulletCollision,
        getBasePosition,
        render,
        renderTrees,
        get cellSize() { return cellSize; },
        get grid() { return grid; },
        STAGES,
    };
})();
