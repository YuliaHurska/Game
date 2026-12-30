// 1. CONSTANTS
const GRID_COLUMNS = 8;
const GRID_ROWS = 11;
const MIN_POSITION = 1;
const START_COLUMN = 4;

const BULLET_INTERVAL = 30;
const SHOOT_ANIMATION_TIME = 200;
const CATCH_ANIMATION_TIME = 500;

const POINTS_PER_ENEMY = 100;
const SPEED_BONUS = 50;

const MAX_SPEED_LEVEL = 10;
const BOSS_WAVE_SPEED_LEVEL = 5;

const BOSS_COUNT = 5;
const BOSS_HEALTH = 2;
const BOSS_POINTS = 300;
const BOSS_START_INTERVAL = 400;
const BOSS_SPEED_UP = 100;
const MIN_BOSS_INTERVAL = 100;

const SPEED_INTERVALS = {
  1: 3000,
  2: 2800,
  3: 2600,
  4: 2400,
  5: 2200,
  6: 2000,
  7: 1800,
  8: 1600,
  9: 1400,
  10: 1200,
};

const LEVELS = [
  { name: "Easy", speed: 1 },
  { name: "Medium", speed: 3 },
  { name: "Hard", speed: 5 },
];

// Перший і останній стовпець у кожному ряду мух
const ENEMY_ROWS = [
  [1, 8],
  [1, 8],
  [2, 7],
  [3, 6],
  [4, 5],
];

// 2. GAME STATE
let ship = null;
let bullets = [];
let enemies = [];
let bosses = [];

let moveInterval; // рух мух або боса
let bulletInterval;

let isGameOver = false;
let isPaused = false;
let isBossWave = false;

let score = 0;
let killedEnemies = 0;
let defeatedBosses = 0;
let speedLevel = 1;
let bossSpeed = BOSS_START_INTERVAL;

// 3. DOM ELEMENTS

// Створює елемент і додає його всередину parent
function createElement(parent, tag, className, text) {
  const element = document.createElement(tag);

  if (className) element.classList.add(className);
  if (text) element.textContent = text;

  parent.appendChild(element);
  return element;
}

const main = document.querySelector("main");

// Game field
const divField = createElement(main, "div", "play_field");

// HUD
const hud = createElement(main, "div", "hud");
hud.hidden = true;

const counters = createElement(hud, "div", "counters");
const flyCounter = createElement(counters, "div", "fly_counter");
const scoreCounter = createElement(counters, "div", "score_counter");
const pauseButton = createElement(hud, "button", "pause_button", "Pause");
const speedCounter = createElement(hud, "div", "speed_counter");

// Start screen
const startScreen = createElement(main, "div", "start_screen");
createElement(startScreen, "h1", "", "Starving Spider");
createElement(
  startScreen,
  "p",
  "game_description",
  "The spider is starving... Catch flies and don't let it run out. Move with ← → and shoot with Space."
);
createElement(startScreen, "h3", "", "Select the game Level");

LEVELS.forEach(function (level, index) {
  const label = createElement(startScreen, "label");

  const radio = createElement(label, "input");
  radio.type = "radio";
  radio.name = "level";
  radio.value = index;
  radio.checked = index === 0;

  label.append(level.name);
});

const startButton = createElement(startScreen, "button", "", "Start");

// Decorative spider animation
const spiderAnimation = createElement(main, "div", "spider_animation");
createElement(spiderAnimation, "div", "spider_web");
const spiderImage = createElement(spiderAnimation, "img", "spider_waiting");
spiderImage.src = "images/spider.png";

// End screen
const endScreen = createElement(main, "div", "end_screen");
endScreen.hidden = true;
createElement(endScreen, "h1", "", "Game Over");
const scoreResult = createElement(endScreen, "p");
const restartButton = createElement(endScreen, "button", "", "Restart");
const newGameButton = createElement(endScreen, "button", "", "New Game");

// Pause screen
const pauseScreen = createElement(main, "div", "pause_screen");
pauseScreen.hidden = true;
createElement(pauseScreen, "h1", "", "Game Paused");
const resumeButton = createElement(pauseScreen, "button", "", "Resume");
const pauseNewGameButton = createElement(
  pauseScreen,
  "button",
  "new_game_button",
  "New Game"
);

// 4. CLASSES

// Спільна основа для всіх об'єктів на полі
class GameObject {
  constructor(field, x, y, className, image) {
    if (!field) {
      throw new Error("Game field is missing");
    }

    if (
      !Number.isInteger(x) ||
      !Number.isInteger(y) ||
      x < MIN_POSITION ||
      x > GRID_COLUMNS ||
      y < MIN_POSITION ||
      y > GRID_ROWS
    ) {
      throw new Error("Invalid position");
    }

    this.x = x;
    this.y = y;
    this.previousY = y;

    this.element = document.createElement("img");
    this.element.classList.add(className);
    this.element.src = image;
    field.appendChild(this.element);

    this.updatePosition();
  }

  updatePosition() {
    this.element.style.gridColumn = this.x;
    this.element.style.gridRow = this.y;
  }

  remove() {
    this.element.remove();
  }
}

class Ship extends GameObject {
  constructor(field, x, y) {
    super(field, x, y, "play_ship", "images/spider.png");
    this.isDead = false;
    this.animationTimeout = null;
  }

  moveRight() {
    if (this.x < GRID_COLUMNS) {
      this.x++;
      this.updatePosition();
    }
  }

  moveLeft() {
    if (this.x > MIN_POSITION) {
      this.x--;
      this.updatePosition();
    }
  }

  // Тимчасово змінює картинку павука
  animate(image, time) {
    clearTimeout(this.animationTimeout);
    this.element.src = image;

    this.animationTimeout = setTimeout(() => {
      if (!this.isDead) {
        this.element.src = "images/spider.png";
      }
    }, time);
  }

  shoot() {
    this.animate("images/spider_attaks.png", SHOOT_ANIMATION_TIME);
    return new Bullet(divField, this.x, this.y - 1);
  }

  catchEnemy() {
    this.animate("images/spider_eat.png", CATCH_ANIMATION_TIME);
  }

  die() {
    this.isDead = true;
    clearTimeout(this.animationTimeout);
    this.element.src = "images/spider_dead.png";
  }
}

class Bullet extends GameObject {
  constructor(field, x, y) {
    super(field, x, y, "play_bullet", "images/bullet.png");
    this.isUsed = false;
  }

  moveUp() {
    this.previousY = this.y;
    this.y--;

    if (this.y >= MIN_POSITION) {
      this.updatePosition();
    }
  }

  markUsed() {
    this.isUsed = true;
    this.remove();
  }
}

class Enemy extends GameObject {
  constructor(field, x, y, className = "play_enemy", image = "images/fly.png") {
    super(field, x, y, className, image);
    this.health = 1;
    this.isDead = false;
  }

  moveDown() {
    this.previousY = this.y;
    this.y++;
    this.updatePosition();
  }

  takeDamage() {
    this.health--;

    if (this.health <= 0) {
      this.isDead = true;
      this.remove();
    }
  }
}

class Boss extends Enemy {
  constructor(field, x, y) {
    super(field, x, y, "play_boss", "images/boss_fly.png");
    this.health = BOSS_HEALTH;
  }

  takeDamage() {
    super.takeDamage();

    if (!this.isDead) {
      this.element.src = "images/boss_fly_damaged.png";
    }
  }
}

// 5. GAME FUNCTIONS

// name: "start", "game" або "end"
function showScreen(name) {
  startScreen.hidden = name !== "start";
  spiderAnimation.hidden = name !== "start";
  hud.hidden = name !== "game";
  endScreen.hidden = name !== "end";
}

function renderCounters() {
  flyCounter.textContent = `Flies: ${killedEnemies}`;
  scoreCounter.textContent = `Score: ${score}`;
  speedCounter.textContent = `Speed: ${speedLevel}/${MAX_SPEED_LEVEL}`;
}

function startTimers() {
  startMoveTimer();
  bulletInterval = setInterval(updateBullets, BULLET_INTERVAL);
}

function startMoveTimer() {
  clearInterval(moveInterval);

  const delay = isBossWave ? bossSpeed : SPEED_INTERVALS[speedLevel];
  moveInterval = setInterval(moveFlies, delay);
}

function stopTimers() {
  clearInterval(moveInterval);
  clearInterval(bulletInterval);
}

function moveFlies() {
  const flies = isBossWave ? bosses : enemies;

  flies.forEach(function (fly) {
    fly.moveDown();
  });

  const reachedBottom = flies.some(function (fly) {
    return fly.y >= GRID_ROWS;
  });

  if (reachedBottom) {
    endGame();
  }
}

function createEnemies() {
  ENEMY_ROWS.forEach(function ([firstColumn, lastColumn], index) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      enemies.push(new Enemy(divField, column, index + 1));
    }
  });
}

function spawnBoss() {
  const randomColumn = Math.floor(Math.random() * GRID_COLUMNS) + MIN_POSITION;
  bosses.push(new Boss(divField, randomColumn, MIN_POSITION));
}

function increaseSpeed() {
  speedLevel = Math.min(speedLevel + 1, MAX_SPEED_LEVEL);
  renderCounters();
}

function startEnemyWave() {
  increaseSpeed();
  createEnemies();
  startMoveTimer();
}

// Коли на полі не залишилось мух, запускає наступний етап
function checkWave() {
  if (isGameOver || enemies.length > 0 || bosses.length > 0) return;

  if (isBossWave) {
    if (defeatedBosses < BOSS_COUNT) {
      spawnBoss();
      return;
    }

    isBossWave = false;
    defeatedBosses = 0;
    bossSpeed = Math.max(MIN_BOSS_INTERVAL, bossSpeed - BOSS_SPEED_UP);
    startEnemyWave();
  } else if (speedLevel >= BOSS_WAVE_SPEED_LEVEL) {
    isBossWave = true;
    spawnBoss();
    startMoveTimer();
  } else {
    startEnemyWave();
  }
}

function isCollision(bullet, fly) {
  // previousY потрібен, щоб куля і муха не "проскочили" одна крізь одну
  return (
    bullet.x === fly.x &&
    Math.min(bullet.y, bullet.previousY) <= Math.max(fly.y, fly.previousY) &&
    Math.max(bullet.y, bullet.previousY) >= Math.min(fly.y, fly.previousY)
  );
}

function hitFly(bullet, fly) {
  if (bullet.isUsed || fly.isDead || !isCollision(bullet, fly)) return;

  bullet.markUsed();
  fly.takeDamage();

  if (!fly.isDead) return;

  ship.catchEnemy();

  if (fly instanceof Boss) {
    defeatedBosses++;
    score += BOSS_POINTS;
  } else {
    killedEnemies++;
    score += POINTS_PER_ENEMY + (speedLevel - 1) * SPEED_BONUS;
  }

  renderCounters();
}

function updateBullets() {
  bullets.forEach(function (bullet) {
    bullet.moveUp();

    enemies.forEach((enemy) => hitFly(bullet, enemy));
    bosses.forEach((boss) => hitFly(bullet, boss));

    if (bullet.y < MIN_POSITION) {
      bullet.markUsed();
    }
  });

  bullets = bullets.filter((bullet) => !bullet.isUsed);
  enemies = enemies.filter((enemy) => !enemy.isDead);
  bosses = bosses.filter((boss) => !boss.isDead);

  checkWave();
}

function resetGame() {
  stopTimers();

  divField.innerHTML = "";
  ship = null;
  bullets = [];
  enemies = [];
  bosses = [];

  isGameOver = false;
  isPaused = false;
  isBossWave = false;
  score = 0;
  killedEnemies = 0;
  defeatedBosses = 0;
  bossSpeed = BOSS_START_INTERVAL;

  pauseScreen.hidden = true;
  pauseButton.style.visibility = "visible";
}

function startGame() {
  try {
    resetGame();

    const selectedRadio = document.querySelector('input[name="level"]:checked');
    speedLevel = LEVELS[Number(selectedRadio.value)].speed;

    showScreen("game");
    renderCounters();

    ship = new Ship(divField, START_COLUMN, GRID_ROWS);
    createEnemies();
    startTimers();
  } catch (error) {
    console.error("Game start error:", error);
    alert(error.message);
  }
}

function openMenu() {
  resetGame();
  showScreen("start");
}

function pauseGame() {
  if (!ship || isGameOver || isPaused) return;

  isPaused = true;
  stopTimers();

  pauseScreen.hidden = false;
  pauseButton.style.visibility = "hidden";
}

function resumeGame() {
  if (!isPaused) return;

  isPaused = false;
  pauseScreen.hidden = true;
  pauseButton.style.visibility = "visible";

  startTimers();
}

function endGame() {
  if (isGameOver) return;

  isGameOver = true;
  stopTimers();
  ship.die();

  scoreResult.textContent = `Score: ${score}`;
  showScreen("end");
}

// 6. EVENT LISTENERS
startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startGame);
newGameButton.addEventListener("click", openMenu);
pauseNewGameButton.addEventListener("click", openMenu);
pauseButton.addEventListener("click", pauseGame);
resumeButton.addEventListener("click", resumeGame);

document.addEventListener("keydown", function (event) {
  if (event.code === "Escape" || event.code === "KeyP") {
    if (isPaused) {
      resumeGame();
    } else {
      pauseGame();
    }
    return;
  }

  if (!ship || isGameOver || isPaused) return;

  if (["ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
    event.preventDefault();
  }

  if (event.code === "ArrowLeft") ship.moveLeft();
  if (event.code === "ArrowRight") ship.moveRight();
  if (event.code === "Space") bullets.push(ship.shoot());
});
