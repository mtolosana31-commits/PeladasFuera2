// ==========================================
// IMÁGENES DE OBSTÁCULOS
// ==========================================
const obstacleImages = [
    'images/obstacle1.png',
    'images/obstacle2.png',
    'images/obstacle3.png',
    'images/obstacle4.png',
    'images/obstacle5.jpeg',
    'images/obstacle6.png'
];

// ==========================================
// ELEMENTOS DEL DOM
// ==========================================
const world = document.getElementById('world');
const ground = document.getElementById('ground');
const playerElement = document.getElementById('player');
const scoreElement = document.getElementById('score-value');
const speedElement = document.getElementById('speed-value');
const highscoreElement = document.getElementById('highscore-value');
const gameOverScreen = document.getElementById('game-over');
const finalScoreElement = document.getElementById('final-score');
const finalHighscoreElement = document.getElementById('final-highscore');
const newRecordElement = document.getElementById('new-record');
const restartButton = document.getElementById('restart-button');
const startScreen = document.getElementById('start-screen');
const startButton = document.getElementById('start-button');
const collisionFlash = document.getElementById('collision-flash');
const gameContainer = document.getElementById('game-container');
const touchControls = document.getElementById('touch-controls');
const bgCanvas = document.getElementById('bg-canvas');
const crashedFace = document.getElementById('crashed-face');

const btnLeft = document.getElementById('btn-left');
const btnRight = document.getElementById('btn-right');
const btnJump = document.getElementById('btn-jump');

// ==========================================
// DETECCIÓN DE DISPOSITIVO TÁCTIL
// ==========================================
const isTouchDevice = () =>
    window.matchMedia('(hover: none) and (pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0;

// Añadir clase al body para ajustes CSS
if (isTouchDevice()) {
    document.body.classList.add('touch-device');
}

// ==========================================
// ALTURA DINÁMICA — corrige barra del navegador en móvil
// ==========================================
function setDynamicSizes() {
    // --vh real (evita el salto de la barra de Chrome en móvil)
    const vh = window.innerHeight * 0.01;
    document.documentElement.style.setProperty('--vh', `${vh}px`);

    // Calcular altura disponible para el juego
    const hudEl = document.getElementById('hud');
    const hudH = hudEl ? hudEl.offsetHeight + 10 : 60; // 10 = margin-bottom
    const wrapperPad = 24; // padding superior/inferior del wrapper
    const touchH = isTouchDevice() ? 80 : 0; // altura de los controles táctiles
    // En landscape muy estrecho, reducir controles
    const isLandscapeThin = window.innerHeight < 500 && window.innerWidth > window.innerHeight;
    const actualTouchH = isLandscapeThin ? 60 : touchH;

    const available = window.innerHeight - hudH - wrapperPad - actualTouchH - 16;
    const gameH = Math.max(200, Math.min(available, 520));
    document.documentElement.style.setProperty('--game-height', `${gameH}px`);

    // Reiniciar canvas de fondo
    initBackground();
}

setDynamicSizes();
window.addEventListener('resize', setDynamicSizes);
// En iOS, orientationchange es más fiable que resize para cambios de orientación
window.addEventListener('orientationchange', () => setTimeout(setDynamicSizes, 200));

// ==========================================
// VARIABLES DEL JUEGO
// ==========================================
let isGameRunning = false;
let score = 0;
let highScore = parseInt(localStorage.getItem('fuckPeladasHighScore')) || 0;
let gameSpeed = 8;
const BASE_SPEED = 8;
let obstacleTimer = null;
let gameLoop = null;
let lastObstacleImageIndex = -1;
let lastCrashedImage = '';

// Jugador
let playerX = 0;
let playerY = 0;
let velocityY = 0;
let velocityX = 0;
const gravity = 1.4;
const jumpPower = 22;
const playerSpeed = 13;
const groundY = 0;

// Teclas / estado de controles
const keys = { left: false, right: false };

// Obstáculos
let obstacles = [];
let groundOffsetZ = 0;

// ==========================================
// FONDO ANIMADO — ESTRELLAS
// ==========================================
const bgCtx = bgCanvas.getContext('2d');
let stars = [];

function initBackground() {
    bgCanvas.width = window.innerWidth;
    bgCanvas.height = window.innerHeight;
    stars = [];
    const count = Math.floor((bgCanvas.width * bgCanvas.height) / 5000);
    for (let i = 0; i < count; i++) {
        stars.push({
            x: Math.random() * bgCanvas.width,
            y: Math.random() * bgCanvas.height,
            r: Math.random() * 1.4 + 0.3,
            twinkleSpeed: Math.random() * 0.008 + 0.002,
            twinklePhase: Math.random() * Math.PI * 2,
            baseAlpha: Math.random() * 0.5 + 0.15
        });
    }
}

function drawBackground(time) {
    bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
    const nebGrad = bgCtx.createRadialGradient(
        bgCanvas.width * 0.3, bgCanvas.height * 0.35, 0,
        bgCanvas.width * 0.3, bgCanvas.height * 0.35, bgCanvas.width * 0.45
    );
    nebGrad.addColorStop(0, 'rgba(40, 0, 80, 0.06)');
    nebGrad.addColorStop(1, 'transparent');
    bgCtx.fillStyle = nebGrad;
    bgCtx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);
    stars.forEach(s => {
        const alpha = s.baseAlpha + Math.sin(time * s.twinkleSpeed + s.twinklePhase) * 0.15;
        bgCtx.beginPath();
        bgCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        bgCtx.fillStyle = `rgba(255,255,255,${Math.max(0.05, alpha)})`;
        bgCtx.fill();
    });
    requestAnimationFrame(drawBackground);
}

initBackground();
drawBackground(0);

// ==========================================
// INIT
// ==========================================
highscoreElement.innerText = highScore;

function init() {
    isGameRunning = true;
    score = 0;
    gameSpeed = BASE_SPEED;
    playerX = 0;
    playerY = groundY;
    velocityY = 0;
    velocityX = 0;

    obstacles.forEach(obs => obs.element.remove());
    obstacles = [];
    document.querySelectorAll('.collision-particle').forEach(p => p.remove());

    scoreElement.innerText = '0';
    speedElement.innerText = '1.0x';
    gameOverScreen.classList.add('hidden');
    startScreen.classList.add('hidden');

    // Mostrar controles táctiles solo en dispositivos táctiles
    if (isTouchDevice()) {
        touchControls.classList.remove('hidden');
        showSwipeHint();
    } else {
        touchControls.classList.add('hidden');
    }

    collisionFlash.classList.remove('active');
    collisionFlash.style.opacity = '0';
    gameContainer.classList.remove('screen-shake');

    gameLoop = requestAnimationFrame(update);
    scheduleNextObstacle();
}

// ==========================================
// GAME LOOP
// ==========================================
function update() {
    if (!isGameRunning) return;

    // Movimiento lateral suave
    if (keys.left) velocityX = lerp(velocityX, -playerSpeed, 0.22);
    else if (keys.right) velocityX = lerp(velocityX, playerSpeed, 0.22);
    else velocityX *= 0.8;

    if (Math.abs(velocityX) < 0.4) velocityX = 0;

    playerX += velocityX;
    playerX = clamp(playerX, -280, 280);

    // Salto
    velocityY -= gravity;
    playerY += velocityY;

    if (playerY <= groundY) {
        playerY = groundY;
        velocityY = 0;
        playerElement.classList.remove('jumping');
    }

    // Actualizar mundo 3D
    world.style.transform = `translate3d(${-playerX}px, ${playerY}px, 0)`;

    // Jugador visual (inclinación)
    const tilt = clamp(velocityX * 1.2, -20, 20);
    playerElement.style.transform = `translateY(${-playerY}px) rotateZ(${tilt}deg)`;

    // Sombra del jugador
    const shadow = document.getElementById('player-shadow');
    if (shadow) {
        const shadowScale = Math.max(0.3, 1 - (playerY / 250));
        shadow.style.transform = `translateX(-50%) scale(${shadowScale})`;
        shadow.style.opacity = shadowScale * 0.7;
    }

    // Mover suelo
    groundOffsetZ += gameSpeed * 0.4;
    if (groundOffsetZ > 60) groundOffsetZ -= 60;
    ground.style.transform = `rotateX(85deg) translateZ(-50px) translateY(${groundOffsetZ}px)`;

    // ==========================================
    // ACTUALIZAR OBSTÁCULOS
    // ==========================================
    for (let i = obstacles.length - 1; i >= 0; i--) {
        let obs = obstacles[i];
        obs.z += gameSpeed;

        obs.element.style.transform = `translate3d(${obs.x}px, -${obs.y}px, ${obs.z}px)`;

        const fadeStart = -1800;
        const fadeFull = -800;
        if (obs.z < fadeStart) {
            obs.element.style.opacity = '0';
        } else if (obs.z < fadeFull) {
            const t = (obs.z - fadeStart) / (fadeFull - fadeStart);
            obs.element.style.opacity = t.toFixed(2);
        } else {
            obs.element.style.opacity = '1';
        }

        // Colisión
        if (obs.z > -40 && obs.z < 40 && !obs.hit) {
            const playerHalfW = 18;
            const obsHalfW = 32;
            const obsHeight = 75;

            const distX = Math.abs(obs.x - playerX);
            const hitX = distX < (playerHalfW + obsHalfW);
            const hitY = playerY < obsHeight;

            if (hitX && hitY) {
                obs.hit = true;
                lastCrashedImage = obs.imageSrc;
                obs.element.classList.add('hit');
                triggerCollision();
                return;
            }
        }

        if (obs.z > 500) {
            obs.element.remove();
            obstacles.splice(i, 1);
        }
    }

    // Puntuación y dificultad
    score += 0.1;
    const displayScore = Math.floor(score);
    scoreElement.innerText = displayScore;

    const speedMult = (1 + score * 0.002).toFixed(1);
    speedElement.innerText = speedMult + 'x';
    gameSpeed = BASE_SPEED + (score * 0.03);

    gameLoop = requestAnimationFrame(update);
}

// ==========================================
// HELPERS
// ==========================================
function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(val, min, max) { return Math.max(min, Math.min(max, val)); }

// ==========================================
// SALTO
// ==========================================
function jump() {
    if (!isGameRunning) return;
    if (playerY === groundY) {
        velocityY = jumpPower;
        playerElement.classList.add('jumping');
    }
}

// ==========================================
// SPAWN DE OBSTÁCULOS
// ==========================================
function getRandomObstacleImage() {
    let index;
    do {
        index = Math.floor(Math.random() * obstacleImages.length);
    } while (index === lastObstacleImageIndex && obstacleImages.length > 1);
    lastObstacleImageIndex = index;
    return obstacleImages[index];
}

function spawnObstacle() {
    if (!isGameRunning) return;

    const obstacleEl = document.createElement('div');
    obstacleEl.classList.add('obstacle');

    const imageSrc = getRandomObstacleImage();
    const img = document.createElement('img');
    img.src = imageSrc;
    img.alt = 'Pelada';
    img.draggable = false;
    obstacleEl.appendChild(img);

    const lanes = [-180, 0, 180];
    const randomLane = lanes[Math.floor(Math.random() * lanes.length)];
    obstacleEl.style.opacity = '0';

    world.appendChild(obstacleEl);
    obstacles.push({
        element: obstacleEl,
        x: randomLane,
        y: 50,
        z: -2000,
        hit: false,
        imageSrc: imageSrc
    });

    scheduleNextObstacle();
}

function scheduleNextObstacle() {
    const minDelay = Math.max(600, 1200 - score * 3);
    const maxDelay = Math.max(1200, 2200 - score * 5);
    const delay = Math.random() * (maxDelay - minDelay) + minDelay;
    clearTimeout(obstacleTimer);
    obstacleTimer = setTimeout(spawnObstacle, delay);
}

// ==========================================
// COLISIÓN
// ==========================================
function triggerCollision() {
    isGameRunning = false;
    cancelAnimationFrame(gameLoop);
    clearTimeout(obstacleTimer);

    collisionFlash.classList.add('active');
    gameContainer.classList.add('screen-shake');
    spawnCollisionParticles();

    if (navigator.vibrate) {
        navigator.vibrate([80, 40, 150, 30, 80]);
    }

    setTimeout(() => {
        gameOver();
    }, 600);
}

function spawnCollisionParticles() {
    const container = document.getElementById('ui-layer');
    const colors = ['#ff1744', '#ff6d00', '#ffd600', '#fff', '#ff4081'];
    const playerRect = playerElement.getBoundingClientRect();
    const containerRect = gameContainer.getBoundingClientRect();
    const cx = playerRect.left - containerRect.left + playerRect.width / 2;
    const cy = playerRect.top - containerRect.top + playerRect.height / 2;

    for (let i = 0; i < 18; i++) {
        const p = document.createElement('div');
        p.className = 'collision-particle';
        const angle = (Math.PI * 2 * i) / 18;
        const dist = 30 + Math.random() * 70;
        const tx = Math.cos(angle) * dist;
        const ty = Math.sin(angle) * dist;
        const size = 3 + Math.random() * 5;

        p.style.width = size + 'px';
        p.style.height = size + 'px';
        p.style.left = cx + 'px';
        p.style.top = cy + 'px';
        p.style.background = colors[Math.floor(Math.random() * colors.length)];
        p.style.boxShadow = `0 0 6px ${p.style.background}`;
        p.style.transition = `all ${0.3 + Math.random() * 0.3}s cubic-bezier(0.25, 1, 0.5, 1)`;
        p.style.opacity = '1';

        container.appendChild(p);
        p.offsetHeight; // force reflow

        requestAnimationFrame(() => {
            p.style.transform = `translate(${tx}px, ${ty}px) scale(0.1)`;
            p.style.opacity = '0';
        });

        setTimeout(() => p.remove(), 800);
    }
}

function gameOver() {
    const finalScore = Math.floor(score);
    finalScoreElement.innerText = finalScore;

    let isNewRecord = false;
    if (finalScore > highScore) {
        highScore = finalScore;
        localStorage.setItem('fuckPeladasHighScore', highScore);
        highscoreElement.innerText = highScore;
        isNewRecord = true;
    }

    finalHighscoreElement.innerText = highScore;

    crashedFace.innerHTML = '';
    if (lastCrashedImage) {
        const img = document.createElement('img');
        img.src = lastCrashedImage;
        img.alt = 'La pelada que te mató';
        crashedFace.appendChild(img);
    }

    if (isNewRecord) {
        newRecordElement.classList.remove('hidden');
    } else {
        newRecordElement.classList.add('hidden');
    }

    gameOverScreen.classList.remove('hidden');
    touchControls.classList.add('hidden');
}

// ==========================================
// CONTROLES — TECLADO
// ==========================================
window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (isGameRunning) {
            jump();
        } else if (!startScreen.classList.contains('hidden')) {
            init();
        } else if (!gameOverScreen.classList.contains('hidden')) {
            init();
        }
    }
});

window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
});

// ==========================================
// CONTROLES TÁCTILES — BOTONES
// Usamos { passive: false } para poder hacer preventDefault
// y evitar que el scroll/zoom del navegador interfiera
// ==========================================
function addTouchBtn(btn, onStart, onEnd) {
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); onStart(); }, { passive: false });
    btn.addEventListener('touchend',   (e) => { e.preventDefault(); if (onEnd) onEnd(); }, { passive: false });
    btn.addEventListener('touchcancel',(e) => { e.preventDefault(); if (onEnd) onEnd(); }, { passive: false });
    // Fallback ratón (útil en emuladores y DevTools)
    btn.addEventListener('mousedown', onStart);
    btn.addEventListener('mouseup',   onEnd || (() => {}));
    btn.addEventListener('mouseleave',onEnd || (() => {}));
}

addTouchBtn(btnLeft,  () => { keys.left = true; },  () => { keys.left = false; });
addTouchBtn(btnRight, () => { keys.right = true; }, () => { keys.right = false; });
addTouchBtn(btnJump,  () => jump());

// ==========================================
// CONTROLES TÁCTILES — SWIPE / GESTOS
// Swipe izquierda/derecha → mover
// Swipe arriba / tap → saltar
// ==========================================
let touchStartX = 0;
let touchStartY = 0;
let touchStartTime = 0;
let swipeActive = false;

const SWIPE_THRESHOLD   = 30;  // px mínimos para considerar swipe
const TAP_MAX_DIST      = 15;  // px máximos para considerar tap
const TAP_MAX_TIME      = 250; // ms máximos para considerar tap
const HOLD_MARGIN       = 40;  // px margen lateral para hold continuo

gameContainer.addEventListener('touchstart', (e) => {
    // No capturar eventos de los botones táctiles
    if (e.target.closest('#touch-controls')) return;
    e.preventDefault();
    const t = e.touches[0];
    touchStartX = t.clientX;
    touchStartY = t.clientY;
    touchStartTime = Date.now();
    swipeActive = true;
}, { passive: false });

gameContainer.addEventListener('touchmove', (e) => {
    if (!swipeActive || e.target.closest('#touch-controls')) return;
    e.preventDefault();

    const t = e.touches[0];
    const dx = t.clientX - touchStartX;
    const dy = t.clientY - touchStartY;

    // Hold lateral: si arrastra más de HOLD_MARGIN → movimiento continuo
    if (Math.abs(dx) > HOLD_MARGIN) {
        keys.left  = dx < 0;
        keys.right = dx > 0;
    } else {
        keys.left  = false;
        keys.right = false;
    }
}, { passive: false });

gameContainer.addEventListener('touchend', (e) => {
    if (!swipeActive || e.target.closest('#touch-controls')) return;
    e.preventDefault();
    swipeActive = false;
    keys.left  = false;
    keys.right = false;

    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartX;
    const dy = t.clientY - touchStartY;
    const dt = Date.now() - touchStartTime;
    const dist = Math.hypot(dx, dy);

    if (!isGameRunning) {
        // En pantallas de inicio/game over, tap para empezar
        if (dist < TAP_MAX_DIST * 3 && dt < 400) {
            if (!startScreen.classList.contains('hidden') ||
                !gameOverScreen.classList.contains('hidden')) {
                init();
            }
        }
        return;
    }

    // Swipe arriba → saltar
    if (dy < -SWIPE_THRESHOLD && Math.abs(dy) > Math.abs(dx)) {
        jump();
        return;
    }

    // Tap simple → saltar
    if (dist < TAP_MAX_DIST && dt < TAP_MAX_TIME) {
        jump();
        return;
    }

    // Swipe izquierda/derecha rápido → empuje lateral inmediato
    if (Math.abs(dx) > SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
        velocityX = dx > 0 ? playerSpeed * 1.5 : -playerSpeed * 1.5;
    }
}, { passive: false });

gameContainer.addEventListener('touchcancel', (e) => {
    swipeActive = false;
    keys.left  = false;
    keys.right = false;
}, { passive: false });

// ==========================================
// BOTONES DE UI (inicio / reinicio)
// ==========================================
startButton.addEventListener('click', init);
restartButton.addEventListener('click', init);

// Prevenir zoom con doble tap en iOS
document.addEventListener('touchend', (e) => {
    // Solo si el target es un botón de UI, no los controles de juego
    if (e.target.closest('#start-button, #restart-button')) return;
}, { passive: false });

// ==========================================
// HINT DE SWIPE (aparece al inicio de partida)
// ==========================================
function showSwipeHint() {
    // Crear el hint si no existe
    let hint = document.getElementById('swipe-hint');
    if (!hint) {
        hint = document.createElement('div');
        hint.id = 'swipe-hint';
        hint.innerText = '← Arrastra o usa botones →';
        document.getElementById('ui-layer').appendChild(hint);
    }
    // Reset de animación
    hint.style.animation = 'none';
    hint.offsetHeight; // reflow
    hint.style.animation = '';
}
