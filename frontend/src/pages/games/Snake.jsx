import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

const BOARD_SIZE = 23;
const STORAGE_KEYS = {
  highScore: "snakeHighScore",
  difficulty: "snakeDifficulty",
  game: "snakeGameState",
};

const DIFFICULTIES = {
  easy: {
    name: "Easy",
    description: "A relaxed pace for beginners",
    speed: 220,
    points: 5,
    color: "#15803d",
  },
  medium: {
    name: "Medium",
    description: "A balanced challenge",
    speed: 150,
    points: 10,
    color: "#1d4ed8",
  },
  hard: {
    name: "Hard",
    description: "A faster and more demanding game",
    speed: 95,
    points: 15,
    color: "#b91c1c",
  },
};

const INITIAL_SNAKE = [
  { x: 10, y: 11 },
  { x: 9, y: 11 },
  { x: 8, y: 11 },
  { x: 7, y: 11 },
];

const DIRECTIONS = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
};

const OPPOSITE = {
  UP: "DOWN",
  DOWN: "UP",
  LEFT: "RIGHT",
  RIGHT: "LEFT",
};

function createFood(snake) {
  const occupied = new Set(snake.map(({ x, y }) => `${x},${y}`));
  const available = [];

  for (let y = 0; y < BOARD_SIZE; y += 1) {
    for (let x = 0; x < BOARD_SIZE; x += 1) {
      if (!occupied.has(`${x},${y}`)) available.push({ x, y });
    }
  }

  if (!available.length) return null;
  return available[Math.floor(Math.random() * available.length)];
}

function createNewGame(difficulty, score = 0, attemptsLeft = 1) {
  const snake = INITIAL_SNAKE.map((part) => ({ ...part }));
  return {
    snake,
    food: createFood(snake),
    direction: "RIGHT",
    nextDirection: "RIGHT",
    score,
    difficulty,
    attemptsLeft,
    status: "playing",
    speed: DIFFICULTIES[difficulty].speed,
    updatedAt: Date.now(),
  };
}

function isValidSavedGame(value) {
  if (!value || typeof value !== "object") return false;
  if (!Array.isArray(value.snake) || value.snake.length < 2) return false;
  if (!value.snake.every((part) =>
    Number.isInteger(part.x) &&
    Number.isInteger(part.y) &&
    part.x >= 0 && part.x < BOARD_SIZE &&
    part.y >= 0 && part.y < BOARD_SIZE
  )) return false;
  if (!DIFFICULTIES[value.difficulty]) return false;
  if (!DIRECTIONS[value.direction] || !DIRECTIONS[value.nextDirection]) return false;
  if (!Number.isFinite(value.score) || value.score < 0) return false;
  if (!Number.isInteger(value.attemptsLeft) || value.attemptsLeft < 0 || value.attemptsLeft > 1) return false;
  if (!value.food || !Number.isInteger(value.food.x) || !Number.isInteger(value.food.y)) return false;
  if (value.food.x < 0 || value.food.x >= BOARD_SIZE || value.food.y < 0 || value.food.y >= BOARD_SIZE) return false;
  return Date.now() - Number(value.updatedAt || 0) < 60 * 60 * 1000;
}

function Snake() {
  const navigate = useNavigate();
  const [screen, setScreen] = useState("menu");
  const [game, setGame] = useState(null);
  const [highScore, setHighScore] = useState(() => {
    try {
      return Number(localStorage.getItem(STORAGE_KEYS.highScore)) || 0;
    } catch {
      return 0;
    }
  });
  const [savedGame, setSavedGame] = useState(null);
  const [notice, setNotice] = useState("");
  const gameRef = useRef(null);
  const timerRef = useRef(null);
  const noticeTimerRef = useRef(null);
  const touchStartRef = useRef(null);

  const publishGame = useCallback((nextGame) => {
    gameRef.current = nextGame;
    setGame({ ...nextGame, snake: nextGame.snake.map((part) => ({ ...part })) });
  }, []);

  const showNotice = useCallback((message) => {
    setNotice(message);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(""), 2400);
  }, []);

  const clearSavedGame = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEYS.game);
    } catch {
      // Storage may be unavailable; the current game can still continue.
    }
    setSavedGame(null);
  }, []);

  const saveCurrentGame = useCallback((current) => {
    if (!current || !["playing", "paused"].includes(current.status)) return;
    try {
      localStorage.setItem(
        STORAGE_KEYS.game,
        JSON.stringify({ ...current, updatedAt: Date.now() })
      );
    } catch {
      // Storage may be full or disabled; do not interrupt gameplay.
    }
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.game);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (isValidSavedGame(parsed)) {
        setSavedGame(parsed);
      } else {
        localStorage.removeItem(STORAGE_KEYS.game);
      }
    } catch {
      try {
        localStorage.removeItem(STORAGE_KEYS.game);
      } catch {
        // Ignore unavailable storage.
      }
    }
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const finishGame = useCallback((current, message) => {
    const finished = { ...current, status: "over" };
    publishGame(finished);
    stopTimer();
    clearSavedGame();
    showNotice(message);
  }, [clearSavedGame, publishGame, showNotice, stopTimer]);

  const startGame = useCallback((level) => {
    if (!DIFFICULTIES[level]) return;
    try {
      localStorage.setItem(STORAGE_KEYS.difficulty, level);
    } catch {
      // Preference persistence is optional.
    }
    clearSavedGame();
    const next = createNewGame(level);
    publishGame(next);
    setScreen("game");
    stopTimer();
  }, [clearSavedGame, publishGame, stopTimer]);

  const continueSavedGame = useCallback(() => {
    if (!savedGame || !isValidSavedGame(savedGame)) {
      clearSavedGame();
      return;
    }
    const restored = {
      ...savedGame,
      status: "playing",
      updatedAt: Date.now(),
    };
    publishGame(restored);
    setScreen("game");
    setSavedGame(null);
    showNotice("Previous game restored.");
  }, [clearSavedGame, publishGame, savedGame, showNotice]);

  const returnToMenu = useCallback(() => {
    stopTimer();
    const current = gameRef.current;
    if (current?.status === "playing") {
      const paused = { ...current, status: "paused", updatedAt: Date.now() };
      try {
        localStorage.setItem(STORAGE_KEYS.game, JSON.stringify(paused));
        setSavedGame(paused);
      } catch {
        // Ignore unavailable storage.
      }
    }
    setScreen("menu");
  }, [stopTimer]);

  const togglePause = useCallback(() => {
    const current = gameRef.current;
    if (!current || current.status === "over") return;

    if (current.status === "playing") {
      const paused = { ...current, status: "paused", updatedAt: Date.now() };
      publishGame(paused);
      saveCurrentGame(paused);
      stopTimer();
      showNotice("Game paused.");
    } else if (current.status === "paused") {
      const resumed = { ...current, status: "playing", updatedAt: Date.now() };
      publishGame(resumed);
      showNotice("Game resumed.");
    }
  }, [publishGame, saveCurrentGame, showNotice, stopTimer]);

  const setDirection = useCallback((newDirection) => {
    const current = gameRef.current;
    if (!current || current.status !== "playing" || !DIRECTIONS[newDirection]) return;

    const currentDirection = current.nextDirection || current.direction;
    if (newDirection === OPPOSITE[currentDirection]) return;

    const updated = { ...current, nextDirection: newDirection };
    gameRef.current = updated;
  }, []);

  const moveSnake = useCallback(() => {
    const current = gameRef.current;
    if (!current || !["playing", "paused"].includes(current.status)) return;

    const direction = current.nextDirection || current.direction;
    const vector = DIRECTIONS[direction];
    const head = current.snake[0];
    const nextHead = { x: head.x + vector.x, y: head.y + vector.y };
    const eating = current.food &&
      nextHead.x === current.food.x &&
      nextHead.y === current.food.y;

    const outside =
      nextHead.x < 0 || nextHead.x >= BOARD_SIZE ||
      nextHead.y < 0 || nextHead.y >= BOARD_SIZE;

    if (outside) {
      if (current.attemptsLeft > 0) {
        finishGame(current, "Collision detected. One recovery attempt is available.");
      } else {
        finishGame(current, `Game over. Final score: ${current.score}.`);
      }
      return;
    }

    // Moving into the current tail position is legal when the snake is not growing,
    // because the tail moves away during this turn.
    const bodyToCheck = eating ? current.snake : current.snake.slice(0, -1);
    const hitSelf = bodyToCheck.some(
      (part) => part.x === nextHead.x && part.y === nextHead.y
    );

    if (hitSelf) {
      if (current.attemptsLeft > 0) {
        finishGame(current, "Collision detected. One recovery attempt is available.");
      } else {
        finishGame(current, `Game over. Final score: ${current.score}.`);
      }
      return;
    }

    const nextSnake = eating
      ? [nextHead, ...current.snake]
      : [nextHead, ...current.snake.slice(0, -1)];

    let nextScore = current.score;
    let nextFood = current.food;
    let nextSpeed = current.speed;

    if (eating) {
      nextScore += DIFFICULTIES[current.difficulty].points;
      nextFood = createFood(nextSnake);
      if (nextScore > highScore) {
        setHighScore(nextScore);
        try {
          localStorage.setItem(STORAGE_KEYS.highScore, String(nextScore));
        } catch {
          // High score persistence is optional.
        }
      }
      if (nextScore > 0 && nextScore % 100 === 0) {
        nextSpeed = Math.max(55, current.speed - 5);
        showNotice("Level pace increased.");
      }
    }

    if (eating && !nextFood) {
      finishGame({ ...current, snake: nextSnake, score: nextScore }, `Board completed. Final score: ${nextScore}.`);
      return;
    }

    const nextGame = {
      ...current,
      snake: nextSnake,
      food: nextFood,
      direction,
      nextDirection: direction,
      score: nextScore,
      speed: nextSpeed,
      updatedAt: Date.now(),
    };

    publishGame(nextGame);
    saveCurrentGame(nextGame);
  }, [finishGame, highScore, publishGame, saveCurrentGame, showNotice]);

  useEffect(() => {
    stopTimer();
    if (screen === "game" && game?.status === "playing") {
      timerRef.current = setInterval(moveSnake, game.speed);
    }
    return stopTimer;
  }, [game?.speed, game?.status, moveSnake, screen, stopTimer]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const keyMap = {
        ArrowUp: "UP",
        ArrowDown: "DOWN",
        ArrowLeft: "LEFT",
        ArrowRight: "RIGHT",
        w: "UP",
        W: "UP",
        s: "DOWN",
        S: "DOWN",
        a: "LEFT",
        A: "LEFT",
        d: "RIGHT",
        D: "RIGHT",
      };

      if (keyMap[event.key]) {
        event.preventDefault();
        setDirection(keyMap[event.key]);
      } else if (event.code === "Space" || event.key.toLowerCase() === "p") {
        if (screen === "game") {
          event.preventDefault();
          togglePause();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [screen, setDirection, togglePause]);

  useEffect(() => {
    const pauseForInterruption = () => {
      const current = gameRef.current;
      if (document.hidden && current?.status === "playing") {
        const paused = { ...current, status: "paused", updatedAt: Date.now() };
        publishGame(paused);
        saveCurrentGame(paused);
        showNotice("Game paused while this page was inactive.");
      }
    };

    document.addEventListener("visibilitychange", pauseForInterruption);
    window.addEventListener("pagehide", pauseForInterruption);
    return () => {
      document.removeEventListener("visibilitychange", pauseForInterruption);
      window.removeEventListener("pagehide", pauseForInterruption);
    };
  }, [publishGame, saveCurrentGame, showNotice]);

  useEffect(() => () => {
    stopTimer();
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
  }, [stopTimer]);

  const useSecondChance = () => {
    const current = gameRef.current;
    if (!current || current.status !== "over" || current.attemptsLeft <= 0) return;

    // Recovery restarts the board while preserving the score and consuming the
    // single recovery attempt. This avoids resuming inside the collision.
    const recovered = createNewGame(
      current.difficulty,
      current.score,
      current.attemptsLeft - 1
    );
    publishGame(recovered);
    setScreen("game");
    showNotice("Recovery used. Continue from a fresh board.");
  };

  const playAgain = () => {
    const current = gameRef.current;
    const level = current?.difficulty || "medium";
    startGame(level);
  };

  const handleTouchStart = (event) => {
    const touch = event.touches?.[0];
    if (touch) touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event) => {
    const start = touchStartRef.current;
    const touch = event.changedTouches?.[0];
    if (!start || !touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;

    if (Math.abs(dx) > Math.abs(dy)) {
      setDirection(dx > 0 ? "RIGHT" : "LEFT");
    } else {
      setDirection(dy > 0 ? "DOWN" : "UP");
    }
    touchStartRef.current = null;
  };

  const goBackToGames = () => {
    returnToMenu();
    navigate("/games");
  };

  return (
    <main className="snake-page">
      <style>{`
        .snake-page {
          min-height: 100vh;
          box-sizing: border-box;
          padding: 28px 18px 36px;
          background: #f3f6fa;
          color: #172033;
          font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }
        .snake-shell { width: min(100%, 760px); margin: 0 auto; }
        .snake-topbar {
          display: flex; align-items: center; justify-content: space-between;
          gap: 14px; margin-bottom: 22px;
        }
        .snake-brand { display: flex; flex-direction: column; gap: 3px; }
        .snake-eyebrow { color: #64748b; font-size: 11px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; }
        .snake-title { margin: 0; color: #10233f; font-size: clamp(24px, 4vw, 32px); font-weight: 800; letter-spacing: -.04em; }
        .snake-button {
          border: 1px solid #d5deea; border-radius: 10px; padding: 10px 15px;
          background: #fff; color: #24364f; font: inherit; font-size: 13px;
          font-weight: 700; cursor: pointer; transition: .18s ease;
        }
        .snake-button:hover { border-color: #8298b5; transform: translateY(-1px); }
        .snake-button:disabled { cursor: not-allowed; opacity: .45; transform: none; }
        .snake-primary { background: #173b68; border-color: #173b68; color: #fff; }
        .snake-primary:hover { background: #102d50; border-color: #102d50; }
        .snake-panel {
          border: 1px solid #e0e7f0; border-radius: 18px; background: #fff;
          box-shadow: 0 12px 35px rgba(18, 38, 63, .07);
        }
        .snake-menu { padding: clamp(22px, 5vw, 38px); }
        .snake-intro { max-width: 560px; margin: 0 auto 28px; text-align: center; }
        .snake-intro h2 { margin: 0 0 9px; color: #142b49; font-size: 22px; }
        .snake-intro p { margin: 0; color: #64748b; line-height: 1.65; font-size: 14px; }
        .snake-difficulty-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
        .snake-level {
          min-height: 160px; padding: 20px 15px; text-align: left;
          border: 1px solid #dce5ef; border-radius: 14px; background: #fbfcfe;
          color: #1b2e49; cursor: pointer; transition: .18s ease;
        }
        .snake-level:hover { border-color: #6e89aa; background: #f3f7fc; transform: translateY(-2px); }
        .snake-level strong { display: block; margin-bottom: 8px; font-size: 17px; }
        .snake-level span { display: block; color: #64748b; font-size: 12px; line-height: 1.5; }
        .snake-level em { display: block; margin-top: 17px; color: #173b68; font-size: 12px; font-style: normal; font-weight: 800; }
        .snake-menu-footer {
          display: flex; justify-content: space-between; align-items: center;
          flex-wrap: wrap; gap: 12px; margin-top: 24px; padding-top: 20px;
          border-top: 1px solid #edf1f6; color: #64748b; font-size: 12px;
        }
        .snake-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 16px; }
        .snake-stat { padding: 13px 15px; border: 1px solid #e0e7f0; border-radius: 12px; background: #fff; }
        .snake-stat span { display: block; color: #64748b; font-size: 10px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; }
        .snake-stat strong { display: block; margin-top: 5px; color: #142b49; font-size: 21px; }
        .snake-game-panel { padding: 18px; }
        .snake-game-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
        .snake-game-head p { margin: 0; color: #64748b; font-size: 12px; }
        .snake-board-wrap { width: min(100%, 540px); margin: 0 auto; padding: 9px; border-radius: 14px; background: #101d30; box-shadow: inset 0 0 0 1px rgba(255,255,255,.08), 0 12px 28px rgba(16,29,48,.18); touch-action: none; }
        .snake-board { display: grid; grid-template-columns: repeat(23, minmax(0, 1fr)); aspect-ratio: 1; overflow: hidden; border-radius: 6px; background: #172940; }
        .snake-cell { min-width: 0; min-height: 0; border: 1px solid rgba(255,255,255,.025); }
        .snake-body { background: #4c8bca; border-radius: 3px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.12); }
        .snake-head { background: #dce9f7; border-radius: 4px; box-shadow: 0 0 8px rgba(220,233,247,.35); }
        .snake-food { position: relative; }
        .snake-food::after { content: ""; position: absolute; inset: 23%; border-radius: 50%; background: #d97757; box-shadow: 0 0 8px rgba(217,119,87,.5); }
        .snake-controls { display: grid; grid-template-columns: repeat(3, 54px); gap: 7px; justify-content: center; margin: 18px auto 4px; }
        .snake-control {
          height: 48px; border: 1px solid #d5deea; border-radius: 11px;
          background: #fff; color: #173b68; font-size: 20px; font-weight: 800; cursor: pointer;
        }
        .snake-control:active { background: #eaf1f8; }
        .snake-control-empty { visibility: hidden; }
        .snake-instructions { margin: 12px 0 0; color: #64748b; text-align: center; font-size: 11px; }
        .snake-overlay {
          position: fixed; inset: 0; z-index: 20; display: grid; place-items: center;
          padding: 18px; background: rgba(10, 22, 38, .68); backdrop-filter: blur(5px);
        }
        .snake-dialog {
          width: min(100%, 380px); padding: 30px; border-radius: 18px;
          background: #fff; text-align: center; box-shadow: 0 25px 70px rgba(0,0,0,.25);
        }
        .snake-dialog h2 { margin: 0 0 8px; color: #142b49; font-size: 24px; }
        .snake-dialog p { margin: 0 0 20px; color: #64748b; font-size: 14px; line-height: 1.6; }
        .snake-dialog-score { margin: 12px 0 22px; color: #173b68; font-size: 34px; font-weight: 800; }
        .snake-dialog-actions { display: flex; justify-content: center; flex-wrap: wrap; gap: 9px; }
        .snake-notice {
          position: fixed; left: 50%; bottom: 22px; z-index: 40; transform: translateX(-50%);
          max-width: calc(100vw - 36px); padding: 11px 17px; border-radius: 10px;
          background: #142b49; color: #fff; font-size: 13px; font-weight: 600;
          box-shadow: 0 8px 24px rgba(0,0,0,.2); text-align: center;
        }
        @media (max-width: 620px) {
          .snake-page { padding: 18px 12px 28px; }
          .snake-difficulty-grid { grid-template-columns: 1fr; }
          .snake-level { min-height: auto; }
          .snake-level em { margin-top: 10px; }
          .snake-game-panel { padding: 10px; }
          .snake-stats { gap: 7px; }
          .snake-stat { padding: 10px; }
          .snake-stat strong { font-size: 18px; }
          .snake-topbar { align-items: flex-start; }
        }
      `}</style>

      <div className="snake-shell">
        <header className="snake-topbar">
          <div className="snake-brand">
            <span className="snake-eyebrow">ZUCA Portal Games</span>
            <h1 className="snake-title">Snake</h1>
          </div>
          <button className="snake-button" onClick={goBackToGames}>Back to games</button>
        </header>

        {screen === "menu" && (
          <motion.section
            className="snake-panel snake-menu"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="snake-intro">
              <h2>Choose your difficulty</h2>
              <p>Guide the snake, collect points and avoid collisions. The game becomes faster as your score increases.</p>
            </div>

            <div className="snake-difficulty-grid">
              {Object.entries(DIFFICULTIES).map(([key, level]) => (
                <button
                  type="button"
                  key={key}
                  className="snake-level"
                  onClick={() => startGame(key)}
                >
                  <strong>{level.name}</strong>
                  <span>{level.description}</span>
                  <em>{level.points} points per item</em>
                </button>
              ))}
            </div>

            <div className="snake-menu-footer">
              <span>Personal best: <strong>{highScore}</strong></span>
              <span>Keyboard: Arrow keys or W, A, S, D</span>
              {savedGame && (
                <button type="button" className="snake-button snake-primary" onClick={continueSavedGame}>
                  Continue saved game
                </button>
              )}
            </div>
          </motion.section>
        )}

        {screen === "game" && game && (
          <>
            <section className="snake-stats" aria-label="Game statistics">
              <div className="snake-stat">
                <span>Current score</span>
                <strong>{game.score}</strong>
              </div>
              <div className="snake-stat">
                <span>Personal best</span>
                <strong>{highScore}</strong>
              </div>
              <div className="snake-stat">
                <span>Difficulty</span>
                <strong style={{ color: DIFFICULTIES[game.difficulty].color, fontSize: 17 }}>
                  {DIFFICULTIES[game.difficulty].name}
                </strong>
              </div>
            </section>

            <section className="snake-panel snake-game-panel">
              <div className="snake-game-head">
                <p>{game.status === "paused" ? "Game paused" : "Game in progress"}</p>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" className="snake-button" onClick={togglePause}>
                    {game.status === "paused" ? "Resume" : "Pause"}
                  </button>
                  <button type="button" className="snake-button" onClick={returnToMenu}>Exit</button>
                </div>
              </div>

              <div
                className="snake-board-wrap"
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
              >
                <div className="snake-board" role="img" aria-label={`Snake game board. Score ${game.score}.`}>
                  {Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, index) => {
                    const x = index % BOARD_SIZE;
                    const y = Math.floor(index / BOARD_SIZE);
                    const segmentIndex = game.snake.findIndex((part) => part.x === x && part.y === y);
                    const isHead = segmentIndex === 0;
                    const isFood = game.food?.x === x && game.food?.y === y;

                    let className = "snake-cell";
                    if (segmentIndex >= 0) className += isHead ? " snake-head" : " snake-body";
                    else if (isFood) className += " snake-food";

                    return <div key={`${x}-${y}`} className={className} />;
                  })}
                </div>
              </div>

              <div className="snake-controls" aria-label="Touch controls">
                <button className="snake-control snake-control-empty" tabIndex={-1} aria-hidden="true" />
                <button className="snake-control" onClick={() => setDirection("UP")} disabled={game.status !== "playing"} aria-label="Move up">↑</button>
                <button className="snake-control snake-control-empty" tabIndex={-1} aria-hidden="true" />
                <button className="snake-control" onClick={() => setDirection("LEFT")} disabled={game.status !== "playing"} aria-label="Move left">←</button>
                <button className="snake-control" onClick={() => setDirection("DOWN")} disabled={game.status !== "playing"} aria-label="Move down">↓</button>
                <button className="snake-control" onClick={() => setDirection("RIGHT")} disabled={game.status !== "playing"} aria-label="Move right">→</button>
              </div>
              <p className="snake-instructions">Use the arrow keys, W A S D, touch controls or swipe on the board.</p>
            </section>
          </>
        )}
      </div>

      <AnimatePresence>
        {game?.status === "paused" && screen === "game" && (
          <motion.div className="snake-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="snake-dialog" initial={{ scale: .96, y: 8 }} animate={{ scale: 1, y: 0 }}>
              <h2>Game paused</h2>
              <p>Your progress is saved. Resume when you are ready.</p>
              <div className="snake-dialog-actions">
                <button className="snake-button snake-primary" onClick={togglePause}>Resume game</button>
                <button className="snake-button" onClick={returnToMenu}>Exit to menu</button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {game?.status === "over" && screen === "game" && (
          <motion.div className="snake-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="snake-dialog" initial={{ scale: .96, y: 8 }} animate={{ scale: 1, y: 0 }}>
              <h2>Game over</h2>
              <p>Your run has ended. Review your score and decide how to continue.</p>
              <div className="snake-dialog-score">{game.score}</div>
              <p>Personal best: <strong>{highScore}</strong></p>
              <div className="snake-dialog-actions">
                {game.attemptsLeft > 0 && (
                  <button className="snake-button snake-primary" onClick={useSecondChance}>Use recovery</button>
                )}
                <button className="snake-button snake-primary" onClick={playAgain}>Play again</button>
                <button className="snake-button" onClick={() => { clearSavedGame(); setScreen("menu"); }}>Change difficulty</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {notice && (
          <motion.div
            className="snake-notice"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
          >
            {notice}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

export default Snake;
