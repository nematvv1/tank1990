/* =============================================
   MAIN.JS — O'yin tsikli (Game Loop)
   =============================================
   requestAnimationFrame asosida barqaror va
   samarali o'yin tsiklini boshqaradi.
   DOM elementlari bilan bog'lanish va
   o'yinni ishga tushirish shu yerda.
   ============================================= */

(function () {
    'use strict';

    // ------------------------------------------
    // DOM ELEMENTLARI
    // ------------------------------------------
    const startScreen     = document.getElementById('start-screen');
    const gameScreen       = document.getElementById('game-screen');
    const startButton      = document.getElementById('start-button');
    const restartButton    = document.getElementById('restart-button');
    const nextStageButton  = document.getElementById('next-stage-button');
    const canvas           = document.getElementById('game-canvas');
    const ctx              = canvas.getContext('2d');

    // ------------------------------------------
    // CANVAS SOZLASH
    // ------------------------------------------
    const CELL_SIZE = 40;
    const COLS = GameMap.COLS;  // 13
    const ROWS = GameMap.ROWS;  // 13
    const CANVAS_W = COLS * CELL_SIZE;
    const CANVAS_H = ROWS * CELL_SIZE;

    canvas.width  = CANVAS_W;
    canvas.height = CANVAS_H;

    // GameState ga cell size yuborish
    GameState.setCellSize(CELL_SIZE);

    // ------------------------------------------
    // ASSET YUKLASH
    // ------------------------------------------
    AssetManager.loadAllPlaceholders(CELL_SIZE);

    // ------------------------------------------
    // INPUT SOZLASH
    // ------------------------------------------
    GameState.setupInput();

    // ------------------------------------------
    // GAME LOOP
    // requestAnimationFrame asosida barqaror tsikl.
    // Delta time (dt) hisoblanadi — har xil FPS dagi
    // qurilmalarda bir xil tezlikni ta'minlash uchun.
    // ------------------------------------------

    let lastTime = 0;
    let running = false;

    /**
     * Asosiy o'yin tsikli.
     * @param {DOMHighResTimeStamp} timestamp — brauzer tomonidan beriladi
     */
    function gameLoop(timestamp) {
        if (!running) return;

        // Delta time hisoblash (sekundda)
        const dt = Math.min((timestamp - lastTime) / 1000, 0.05); // Max 50ms (lag protection)
        lastTime = timestamp;

        // --- UPDATE ---
        GameState.update(dt);

        // --- RENDER ---
        GameState.render(ctx);

        // Keyingi kadr
        requestAnimationFrame(gameLoop);
    }

    /**
     * O'yin tsiklini boshlash.
     */
    function startLoop() {
        if (running) return;
        running = true;
        lastTime = performance.now();
        requestAnimationFrame(gameLoop);
        console.log('[Main] Game Loop boshlandi');
    }

    /**
     * O'yin tsiklini to'xtatish.
     */
    function stopLoop() {
        running = false;
        console.log('[Main] Game Loop to\'xtatildi');
    }

    // ------------------------------------------
    // EVENT HANDLERS
    // ------------------------------------------

    /**
     * START tugmasi — audio init + o'yinni boshlash.
     * Brauzer autoplay siyosati tufayli AudioContext
     * faqat foydalanuvchi bilan interaksiya paytida yaratiladi.
     */
    startButton.addEventListener('click', () => {
        // 1. Audio tizimini ishga tushirish
        AudioController.init();

        // 2. Start ekranini yashirish, game ekranini ko'rsatish
        startScreen.classList.add('hidden');
        gameScreen.classList.remove('hidden');

        // 3. O'yinni boshlash
        GameState.startGame();

        // 4. Game Loop ni boshlash
        startLoop();
    });

    /**
     * RESTART tugmasi — qaytadan boshlash.
     */
    restartButton.addEventListener('click', () => {
        GameState.restartGame();
        if (!running) startLoop();
    });

    /**
     * NEXT STAGE tugmasi — keyingi daraja.
     */
    nextStageButton.addEventListener('click', () => {
        GameState.nextStage();
        if (!running) startLoop();
    });

    // ------------------------------------------
    // FPS COUNTER (ixtiyoriy — debug uchun)
    // ------------------------------------------
    let fpsFrames = 0;
    let fpsTime = 0;
    let fpsDisplay = 0;

    // Agar kerak bo'lsa, konsolda ko'rsatish uchun
    // setInterval(() => { console.log('FPS:', fpsDisplay); }, 2000);

    console.log('[Main] Tank 1990 — barcha modullar yuklandi. START tugmasini bosing!');
})();
