/* =============================================
   GAME.JS — O'yin holati va boshqaruv
   =============================================
   O'yinning umumiy holatini saqlaydi:
   - Darajalar bo'yicha o'tish
   - Dushmanlarni spawn qilish
   - Score, lives, stage boshqaruvi
   - Player input
   ============================================= */

const GameState = (function () {
    'use strict';

    // ------------------------------------------
    // O'YIN HOLATI
    // ------------------------------------------
    let state = 'menu';    // 'menu' | 'playing' | 'paused' | 'gameover' | 'stage_clear'
    let score = 0;
    let lives = 3;
    let currentStage = 0;
    let cellSize = 40;

    /** @type {TankModule.PlayerTank|null} */
    let player = null;

    /** @type {TankModule.EnemyTank[]} */
    let enemies = [];

    /** Dushmanlar navbati (spawn qilinishi kerak) */
    let enemyQueue = [];

    /** Spawn timer */
    let spawnTimer = 0;
    const SPAWN_INTERVAL = 3; // sekund

    /** Maksimal bir vaqtda maydonacha dushmanlar */
    const MAX_ACTIVE_ENEMIES = 4;

    /** Har bir darajadagi umumiy dushmanlar soni */
    const ENEMIES_PER_STAGE = 10;

    /** Dushman spawn pozitsiyalari (grid koordinata) */
    const ENEMY_SPAWN_POINTS = [
        { col: 0, row: 0 },
        { col: 6, row: 0 },
        { col: 12, row: 0 },
    ];

    /** Player spawn pozitsiyasi */
    const PLAYER_SPAWN = { col: 4, row: 11 };

    // ------------------------------------------
    // INPUT boshqaruvi
    // ------------------------------------------
    const keys = {};

    function setupInput() {
        window.addEventListener('keydown', (e) => {
            keys[e.code] = true;

            // Pauza — faqat o'yin paytida
            if (e.code === 'KeyP' && (state === 'playing' || state === 'paused')) {
                togglePause();
            }
        });

        window.addEventListener('keyup', (e) => {
            keys[e.code] = false;
        });
    }

    // ------------------------------------------
    // GAME LIFECYCLE
    // ------------------------------------------

    /**
     * O'yinni boshlash (START tugmasidan keyin).
     */
    function startGame() {
        state = 'playing';
        score = 0;
        lives = 3;
        currentStage = 0;

        _loadStage(currentStage);
        _updateHUD();

        console.log('[GameState] O\'yin boshlandi!');
    }

    /**
     * Darajani yuklash.
     * @param {number} stageIndex
     */
    function _loadStage(stageIndex) {
        // Xaritani yuklash
        GameMap.loadStage(stageIndex, cellSize);

        // Player yaratish
        player = new TankModule.PlayerTank(PLAYER_SPAWN.col, PLAYER_SPAWN.row, cellSize);

        // Dushmanlar navbatini tiklash
        enemies = [];
        enemyQueue = [];
        for (let i = 0; i < ENEMIES_PER_STAGE; i++) {
            enemyQueue.push(i);
        }
        spawnTimer = 0;

        // Birinchi dushmanlarni spawn qilish
        _spawnEnemy();
        _spawnEnemy();

        // O'qlarni tozalash
        BulletManager.clear();

        state = 'playing';
        _updateHUD();
    }

    /**
     * Bitta dushman tank spawn qilish.
     */
    function _spawnEnemy() {
        if (enemyQueue.length === 0) return;
        if (enemies.filter(e => e.alive).length >= MAX_ACTIVE_ENEMIES) return;

        const id = enemyQueue.shift();
        const spawnPoint = ENEMY_SPAWN_POINTS[id % ENEMY_SPAWN_POINTS.length];

        // Spawn nuqtasi bo'shmi tekshirish — 1.5 katak radius (float pozitsiya uchun)
        let blocked = false;
        for (const e of enemies) {
            if (!e.alive) continue;
            const dx = e.col - spawnPoint.col;
            const dy = e.row - spawnPoint.row;
            if (Math.sqrt(dx * dx + dy * dy) < 1.5) {
                blocked = true;
                break;
            }
        }
        // Player bilan ham tekshirish
        if (!blocked && player && player.alive) {
            const dx = player.col - spawnPoint.col;
            const dy = player.row - spawnPoint.row;
            if (Math.sqrt(dx * dx + dy * dy) < 1.5) blocked = true;
        }

        if (blocked) {
            enemyQueue.unshift(id);
            return;
        }

        const enemy = new TankModule.EnemyTank(spawnPoint.col, spawnPoint.row, cellSize, id);
        enemies.push(enemy);
    }

    // ------------------------------------------
    // UPDATE — Har bir kadrda chaqiriladi
    // ------------------------------------------

    /**
     * @param {number} dt — delta vaqt (sekundda)
     */
    function update(dt) {
        if (state !== 'playing') return;

        // --- Player input ---
        let playerMoved = false;
        const allTanks = [player, ...enemies];

        if (keys['ArrowUp'] || keys['KeyW']) {
            playerMoved = player.move('up', dt, allTanks);
        } else if (keys['ArrowDown'] || keys['KeyS']) {
            playerMoved = player.move('down', dt, allTanks);
        } else if (keys['ArrowLeft'] || keys['KeyA']) {
            playerMoved = player.move('left', dt, allTanks);
        } else if (keys['ArrowRight'] || keys['KeyD']) {
            playerMoved = player.move('right', dt, allTanks);
        }

        if (keys['Space']) {
            player.shoot();
        }

        // Player update
        player.update(dt);

        // --- Enemies AI ---
        const playerPos = player.alive ? { col: player.col, row: player.row } : null;
        for (const enemy of enemies) {
            enemy.updateAI(dt, allTanks, playerPos);
            enemy.update(dt);
        }

        // --- O'qlarni yangilash ---
        BulletManager.updateAll(dt);

        // --- TO'QNASHUV: O'qlar ↔ Tanklar ---

        // Player — dushman o'qlari tekshiruvi
        if (player.alive && !player.exploding) {
            const hit = BulletManager.checkHits(player.col, player.row, 'player');
            if (hit) {
                if (player.shieldTimer <= 0) {
                    player.destroy();
                    lives--;
                    _updateHUD();

                    if (lives <= 0) {
                        _gameOver();
                    } else {
                        setTimeout(() => {
                            player.respawn(PLAYER_SPAWN.col, PLAYER_SPAWN.row);
                        }, 1500);
                    }
                }
            }
        }

        // Dushmanlar — player o'qlari tekshiruvi
        for (let i = enemies.length - 1; i >= 0; i--) {
            const enemy = enemies[i];
            if (!enemy.alive || enemy.exploding) continue;

            const hit = BulletManager.checkHits(enemy.col, enemy.row, 'enemy');
            if (hit) {
                enemy.destroy();
                score += 100;
                _updateHUD();
            }
        }

        // O'lik dushmanlarni tozalash
        enemies = enemies.filter(e => e.alive || e.exploding);

        // --- Dushman spawn ---
        spawnTimer += dt;
        if (spawnTimer >= SPAWN_INTERVAL) {
            spawnTimer = 0;
            _spawnEnemy();
        }

        // --- Stage tugadimi? ---
        const activeEnemies = enemies.filter(e => e.alive || e.exploding).length;
        if (enemyQueue.length === 0 && activeEnemies === 0) {
            _stageClear();
        }
    }

    // ------------------------------------------
    // RENDER
    // ------------------------------------------

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    function render(ctx) {
        const canvasW = GameMap.COLS * cellSize;
        const canvasH = GameMap.ROWS * cellSize;

        // Fonni tozalash
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvasW, canvasH);

        // Xaritani chizish (daraxtlardan tashqari)
        GameMap.render(ctx);

        // O'qlar
        BulletManager.renderAll(ctx);

        // Player tank
        if (player) {
            player.render(ctx);
        }

        // Dushman tanklari
        for (const enemy of enemies) {
            enemy.render(ctx);
        }

        // Daraxtlar qatlami (tanklarning ustida)
        GameMap.renderTrees(ctx);
    }

    // ------------------------------------------
    // GAME STATE CHANGES
    // ------------------------------------------

    function togglePause() {
        if (state === 'playing') {
            state = 'paused';
            AudioController.suspend();
            document.getElementById('pause-overlay').classList.remove('hidden');
        } else if (state === 'paused') {
            state = 'playing';
            AudioController.resume();
            document.getElementById('pause-overlay').classList.add('hidden');
        }
    }

    function _gameOver() {
        state = 'gameover';
        AudioController.play('gameover', 0.8);

        setTimeout(() => {
            document.getElementById('final-score').textContent = score;
            document.getElementById('gameover-overlay').classList.remove('hidden');
        }, 1000);
    }

    function _stageClear() {
        state = 'stage_clear';
        AudioController.play('stage_clear', 0.8);

        setTimeout(() => {
            document.getElementById('stage-score').textContent = score;
            document.getElementById('stage-complete-overlay').classList.remove('hidden');
        }, 1000);
    }

    function nextStage() {
        document.getElementById('stage-complete-overlay').classList.add('hidden');
        currentStage++;
        _loadStage(currentStage);
    }

    function restartGame() {
        document.getElementById('gameover-overlay').classList.add('hidden');
        document.getElementById('stage-complete-overlay').classList.add('hidden');
        startGame();
    }

    /** Baza yo'q bo'lganida (bullet.js dan chaqiriladi) */
    function onBaseDestroyed() {
        if (state !== 'playing') return;
        lives = 0;
        _gameOver();
    }

    // ------------------------------------------
    // HUD yangilash
    // ------------------------------------------
    function _updateHUD() {
        document.getElementById('stage-number').textContent = currentStage + 1;
        document.getElementById('score-value').textContent = score;
        document.getElementById('lives-value').textContent = lives;
        const remaining = enemyQueue.length + enemies.filter(e => e.alive).length;
        document.getElementById('enemies-value').textContent = remaining;
    }

    // ------------------------------------------
    // GETTERS
    // ------------------------------------------
    function getState() { return state; }
    function getScore() { return score; }
    function getLives() { return lives; }
    function getStage() { return currentStage; }
    function getCellSize() { return cellSize; }

    function setCellSize(s) { cellSize = s; }

    return {
        setupInput,
        startGame,
        update,
        render,
        togglePause,
        nextStage,
        restartGame,
        onBaseDestroyed,
        getState,
        getScore,
        getLives,
        getStage,
        getCellSize,
        setCellSize,
    };
})();