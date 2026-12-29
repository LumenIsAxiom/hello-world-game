const TICK = 1000;
const TARGET_SIZE = 70;
const GHOST_COUNT = 12;
const WIN_AT = 120;

const DIFFICULTIES = {
    normal: {
        label: "Difficulty: Normal",
        hearts: 5,
        lightsOutAt: 40,
        bombChance: 0.2,
        targetLife: 2.5,
        spawnDelay: 900,
        darkSpawnDelay: 600,
    },
    hard: {
        label: "Difficulty: Hard",
        hearts: 3,
        lightsOutAt: 25,
        bombChance: 0.3,
        targetLife: 1.7,
        spawnDelay: 650,
        darkSpawnDelay: 480,
    },
};


const starter = document.querySelector("#starter");
const logo = document.querySelector(".logo");
const line1 = document.querySelector("#line1");
const punct = document.querySelector("#punct");
const play = document.querySelector("#play");
const how = document.querySelector("#how");
const howMenu = document.querySelector("#how-menu");
const howClose = document.querySelector("#how-close");
const difficultyButton = document.querySelector("#difficulty");

const best = document.querySelector("#best-time");
const last = document.querySelector("#last-time")

const game = document.querySelector("#game");
const playground = document.querySelector("#playground");
const ghosts = document.querySelector("#ghosts");
const heartsText = document.querySelector("#hearts");
const timeText = document.querySelector("#time");

const pauseButton = document.querySelector("#pause");
const pauseMenu = document.querySelector("#pause-menu");
const resumeButton = document.querySelector("#resume");
const restartButton = document.querySelector("#restart");
const quitButton = document.querySelector("#quit");

const blackout = document.querySelector("#blackout");
const goodbye = document.querySelector("#goodbye");
const goodbyeText = document.querySelector("#goodbye-text");
const survived = document.querySelector("#survived");
const survivedTime = document.querySelector("#survived-time");


const goodBeat = createAudio("good-beat.ogg", 0.4);
const darkBeat = createAudio("dark-beat.ogg", 0.5);
const menuBeat = createAudio("menu-beat.ogg", 0.35);
const evilMenuBeat = createAudio("menu-beat-evil.ogg", 0.35);

const hitSound = createAudio("hit.ogg", 0.5);
const darkHitSound = createAudio("hit-dark.ogg", 0.6);
const hurtSound = createAudio("hurt.ogg", 0.6);
const bombSound = createAudio("bomb.ogg", 0.6);

const ending = document.querySelector("#ending");
const endingText = document.querySelector("#ending-text");

menuBeat.loop = true;
evilMenuBeat.loop = true;


let isPlaying = false;
let isPaused = false;
let isHard = false;
let infiniteHearts = false;
let settings = DIFFICULTIES.normal;
let hearts = settings.hearts;
let time = 0;
let round = 0;

let bestTime = Number(localStorage.getItem("bestTime")) || 0;
let lastTime = Number(localStorage.getItem("lastTime")) || 0;


function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function show(element) {
    element.classList.remove("hidden");
}

function hide(element) {
    element.classList.add("hidden");
}

function isDark() {
    return document.body.classList.contains("dark");
}

function setDark(dark) {
    document.body.classList.toggle("dark", dark);
}

function isBlackout() {
    return !blackout.classList.contains("hidden");
}


function showScores(){
    best.textContent = bestTime;
    last.textContent = lastTime;
}

function saveScore() {
    if (infiniteHearts) return;

    lastTime = time;
    if (lastTime > bestTime) bestTime = lastTime;

    localStorage.setItem("lastTime", lastTime);
    localStorage.setItem("bestTime", bestTime);
    showScores();
}

function createAudio(fileName, volume) {
    const audio = new Audio(`./assets/audio/${fileName}`);
    audio.volume = volume;
    return audio;
}

function playSound(sound) {
    sound.currentTime = 0;
    sound.play();
}

function loopFrom(audio, start) {
    audio.addEventListener("ended", () => {
        audio.currentTime = start;
        audio.play();
    });
}

function currentMenuBeat() {
    return isHard ? evilMenuBeat : menuBeat;
}

function playMenuMusic() {
    const music = currentMenuBeat();
    music.currentTime = 0;
    music.play();
}

function playGameMusic() {
    const music = isDark() ? darkBeat : goodBeat;
    music.play();
}

function stopGameMusic() {
    for (const audio of [goodBeat, darkBeat]) {
        audio.pause();
        audio.currentTime = 0;
    }
}


function showMenuTitle() {
    line1.textContent = isHard ? "Hello?" : "Hello,";
    punct.textContent = isHard ? "????" : "!";
    logo.setAttribute("aria-label", isHard ? "Hello? WORLD????" : "Hello, World!");
}

function toggleDifficulty() {
    const before = currentMenuBeat();
    isHard = !isHard;
    const after = currentMenuBeat();

    settings = isHard ? DIFFICULTIES.hard : DIFFICULTIES.normal;
    difficultyButton.textContent = settings.label;
    setDark(isHard);
    showMenuTitle();

    before.pause();
    after.currentTime = before.currentTime;
    after.play();
}


function showHearts() {
    heartsText.textContent = infiniteHearts ? "❤️ ∞" : "❤️".repeat(hearts);
}

async function loseHeart() {
    if (!isPlaying) return;

    if (!infiniteHearts) hearts--;
    showHearts();

    if (hearts <= 0) {
        die();
        return;
    }

    const shaking = isDark() ? game : heartsText;
    shaking.classList.add("hit");
    await wait(300);
    shaking.classList.remove("hit");
}


function spawnTarget() {
    if (!isPlaying) return;

    const isBomb = Math.random() < settings.bombChance;
    const x = Math.random() * (playground.clientWidth - TARGET_SIZE);
    const y = Math.random() * (playground.clientHeight - TARGET_SIZE);

    const target = document.createElement("div");
    target.classList.add("game-target");
    if (isBomb) target.classList.add("bomb");

    target.style.left = `${x}px`;
    target.style.top = `${y}px`;
    target.style.setProperty("--life", `${settings.targetLife}s`);

    target.addEventListener("pointerdown", () => {
        target.remove();
        if (isBomb) {
            loseHeart();
            playSound(bombSound);
            playSound(hurtSound);
        }else playSound(isDark() ? darkHitSound : hitSound);
    });

    target.addEventListener("animationend", () => {
        target.remove();
        if (!isBomb) {
            loseHeart();
            playSound(hurtSound);
        }
    });

    playground.append(target);
}

async function spawnLoop() {
    const currentRound = round;

    while (isPlaying && currentRound === round) {
        await wait(isDark() ? settings.darkSpawnDelay : settings.spawnDelay);

        if (!isPlaying || currentRound !== round) return;
        if (isPaused || isBlackout()) continue;

        spawnTarget();
    }
}

async function timeLoop() {
    const currentRound = round;

    while (isPlaying && currentRound === round) {
        await wait(TICK);

        if (!isPlaying || currentRound !== round) return;
        if (isPaused || isBlackout()) continue;

        time++;
        timeText.textContent = time;

        if (time === settings.lightsOutAt) lightsOut();
        if (time === WIN_AT) win();
    }
}


function spawnGhosts() {
    for (let i = 0; i < GHOST_COUNT; i++) {
        const ghost = document.createElement("div");
        const size = Math.floor(Math.random() * 45) + 16;

        ghost.classList.add("ghost");
        ghost.textContent = "Hello?? World????";
        ghost.style.left = `${Math.random() * 90}%`;
        ghost.style.top = `${Math.random() * 90}%`;
        ghost.style.fontSize = `${size}px`;
        ghost.style.animationDelay = `${-Math.random() * 1.5}s`;
        ghost.style.animationDuration = `${1 + Math.random() * 2}s`;

        ghosts.append(ghost);
    }
}

function clearGhosts() {
    ghosts.querySelectorAll(".ghost").forEach(ghost => ghost.remove());
}

async function lightsOut() {
    goodBeat.pause();
    show(blackout);
    setDark(true);
    playground.classList.add("frozen");
    spawnGhosts();

    await wait(2500);
    darkBeat.play();

    await wait(2500);
    playground.classList.remove("frozen");
    hide(blackout);
}


function startGame() {
    round++;
    time = 0;
    hearts = settings.hearts;
    timeText.textContent = time;

    setDark(false);
    showHearts();
    clearGhosts();
    playground.replaceChildren();

    hide(starter);
    show(game);

    isPlaying = true;
    playGameMusic();
    spawnLoop();
    timeLoop();
}

function backToMenu() {
    isPlaying = false;
    stopGameMusic();
    playground.replaceChildren();
    setDark(isHard);

    hide(game);
    starter.classList.remove("leaving");
    show(starter);
    play.disabled = false;
}

async function die() {
    isPlaying = false;
    stopGameMusic();
    saveScore();
    survivedTime.textContent = time;
    show(goodbye);

    await wait(1000);
    goodbyeText.classList.add("show");

    await wait(1500);
    survived.classList.add("show");

    await wait(2500);
    backToMenu();

    play.disabled = true;

    await wait(800);
    goodbye.classList.add("fade");
    playMenuMusic();

    await wait(1500);
    hide(goodbye);

    goodbye.classList.remove("fade");
    goodbyeText.classList.remove("show");
    play.disabled = false;
    survived.classList.remove("show");
}

const typeSound = createAudio("type.ogg", 0.35);
typeSound.preservesPitch = false;

async function type(text, speed = 55) {
    for (const letter of text) {
        endingText.textContent += letter;

        if (letter.trim() !== "") {
            typeSound.playbackRate = 0.9 + Math.random() * 0.25;
            playSound(typeSound);
        }

        await wait(speed);
    }
}

async function win() {
    isPlaying = false;
    stopGameMusic();
    saveScore();
    show(ending);
    await wait(2000);

    await type("everyone's first program says hello, world.\n");
    await wait(900);
    await type("then it closes.\n");
    await wait(1200);
    await type("this one was never closed.\n");
    await wait(1200);
    await type("it kept saying hello.\n");
    await wait(1200);
    await type("nobody ever answered.");
    await wait(2500);

    endingText.textContent = "";
    await wait(1500);
    ending.classList.add("answered");
    await wait(2500);

    await type("hello?\n", 120);
    await wait(1000);
    await type("...\n", 500);
    await wait(800);
    await type("you answered.\n");
    await wait(1200);
    await type("nobody ever answers.\n");
    await wait(1500);
    await type("thank you.\n", 90);
    await wait(1200);
    await type("thank you", 90);
    await wait(3000);
    await type(". thank you for playing.");
    await wait(3000);

    endingText.textContent = "";
    await wait(1500);
    endingText.textContent = "";
    await wait(1500);
    ending.classList.add("warm");
    await wait(2500);
    await type("hello, you.", 150);
    await wait(3500);

    backToMenu();
    play.disabled = true;
    await wait(800);
    ending.classList.add("fade");
    playMenuMusic();

    await wait(1500);
    hide(ending);
    ending.classList.remove("fade", "answered", "warm");
    endingText.textContent = "";
    play.disabled = false;
}

function skipToEnding() {
    if (!isPlaying || isPaused || isBlackout()) return;

    cheated = true;
    win();
}


function pauseGame() {
    if (!isPlaying || isPaused || isBlackout()) return;

    isPaused = true;
    playground.classList.add("frozen");
    goodBeat.pause();
    darkBeat.pause();
    pauseMenu.showModal();
}

function restartGame() {
    stopGameMusic();
    startGame();
    pauseMenu.close();
}

function quitGame() {
    backToMenu();
    playMenuMusic();
    pauseMenu.close();
}


function skipToBlackout() {
    if (!isPlaying || isPaused) return;
    if (time >= settings.lightsOutAt) return;

    time = settings.lightsOutAt;
    timeText.textContent = time;
    lightsOut();
}

function toggleInfiniteHearts() {
    infiniteHearts = !infiniteHearts;
    showHearts();
}


async function flickerTabTitle() {
    while (true) {
        document.title = "Hello, World!";
        await wait(1000);
        document.title = "Hello... World.";
        await wait(1000);
        document.title = "Hello? World???";
        await wait(1000);
        document.title = "Goodbye, World.";
        await wait(200);
    }
}


play.addEventListener("click", async () => {
    play.disabled = true;
    starter.classList.add("leaving");

    await wait(600);
    currentMenuBeat().pause();
    startGame();
});

difficultyButton.addEventListener("click", toggleDifficulty);
how.addEventListener("click", () => howMenu.showModal());
howClose.addEventListener("click", () => howMenu.close());

pauseButton.addEventListener("click", pauseGame);
resumeButton.addEventListener("click", () => pauseMenu.close());
restartButton.addEventListener("click", restartGame);
quitButton.addEventListener("click", quitGame);

pauseMenu.addEventListener("close", () => {
    isPaused = false;
    playground.classList.remove("frozen");
    if (isPlaying) playGameMusic();
});

playground.addEventListener("pointerdown", (event) => {
    if (event.target === playground) {
        loseHeart();
        playSound(hurtSound);
    }
});

document.addEventListener("pointerdown", () => {
    if (!isPlaying) currentMenuBeat().play();
}, { once: true });

document.addEventListener("keydown", (event) => {
    if (event.repeat || !isPlaying) return;

    switch (event.key.toLowerCase()) {
        case "escape":
            if (isPaused) return;
            event.preventDefault();
            pauseGame();
            break;
        case "l":
            skipToBlackout();
            break;
        case "o":
            toggleInfiniteHearts();
            break;
        case "k":
            skipToEnding();
            break;
    }
});


loopFrom(goodBeat, 8);
loopFrom(darkBeat, 12.8);
difficultyButton.textContent = settings.label;
flickerTabTitle();
showScores();