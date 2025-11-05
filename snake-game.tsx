'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useAccount } from 'wagmi';
import { sdk } from '@farcaster/miniapp-sdk';

type Position = { x: number; y: number };
type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

interface SnakeGameProps {
  onGameOver: (score: number) => void;
}

const GRID_SIZE = 20;
const CELL_SIZE = 20;
const INITIAL_SPEED = 150;

export function SnakeGame({ onGameOver }: SnakeGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameStarted, setGameStarted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [score, setScore] = useState(0);
  const [direction, setDirection] = useState<Direction>('RIGHT');
  const [snake, setSnake] = useState<Position[]>([{ x: 10, y: 10 }]);
  const [food, setFood] = useState<Position>({ x: 15, y: 15 });
  const [gameOver, setGameOver] = useState(false);
  const { address } = useAccount();

  const gameLoopRef = useRef<NodeJS.Timeout | null>(null);
  const nextDirectionRef = useRef<Direction>('RIGHT');
  const [isMobile, setIsMobile] = useState(false);

  // Detect mobile device
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Generate random food position
  const generateFood = useCallback((snakeBody: Position[]): Position => {
    let newFood: Position;
    do {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
    } while (snakeBody.some((segment: Position) => segment.x === newFood.x && segment.y === newFood.y));
    return newFood;
  }, []);

  // Move snake
  const moveSnake = useCallback(() => {
    if (isPaused || gameOver) return;

    setSnake((prevSnake: Position[]) => {
      const head = prevSnake[0];
      const currentDirection = nextDirectionRef.current;
      let newHead: Position;

      switch (currentDirection) {
        case 'UP':
          newHead = { x: head.x, y: head.y - 1 };
          break;
        case 'DOWN':
          newHead = { x: head.x, y: head.y + 1 };
          break;
        case 'LEFT':
          newHead = { x: head.x - 1, y: head.y };
          break;
        case 'RIGHT':
          newHead = { x: head.x + 1, y: head.y };
          break;
      }

      // Check collision with walls
      if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
        setGameOver(true);
        onGameOver(score);
        return prevSnake;
      }

      // Check collision with self
      if (prevSnake.some((segment: Position) => segment.x === newHead.x && segment.y === newHead.y)) {
        setGameOver(true);
        onGameOver(score);
        return prevSnake;
      }

      const newSnake = [newHead, ...prevSnake];

      // Check if food eaten
      if (newHead.x === food.x && newHead.y === food.y) {
        setScore((s: number) => s + 10);
        setFood(generateFood(newSnake));
      } else {
        newSnake.pop();
      }

      return newSnake;
    });
  }, [food, generateFood, gameOver, isPaused, onGameOver, score]);

  // Handle keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!gameStarted) {
        if (e.key === ' ' || e.key === 'Enter') {
          setGameStarted(true);
        }
        return;
      }

      if (e.key === ' ') {
        setIsPaused((p: boolean) => !p);
        return;
      }

      const newDirection = {
        ArrowUp: 'UP',
        ArrowDown: 'DOWN',
        ArrowLeft: 'LEFT',
        ArrowRight: 'RIGHT',
        w: 'UP',
        s: 'DOWN',
        a: 'LEFT',
        d: 'RIGHT',
        W: 'UP',
        S: 'DOWN',
        A: 'LEFT',
        D: 'RIGHT',
      }[e.key] as Direction | undefined;

      if (newDirection) {
        const opposites: Record<string, string> = {
          UP: 'DOWN',
          DOWN: 'UP',
          LEFT: 'RIGHT',
          RIGHT: 'LEFT',
        };
        if (opposites[direction as keyof typeof opposites] !== newDirection) {
          setDirection(newDirection);
          nextDirectionRef.current = newDirection;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameStarted, direction]);

  // Handle button controls
  const handleDirectionChange = (newDirection: Direction) => {
    if (!gameStarted || gameOver) return;
    
    const opposites: Record<string, string> = {
      UP: 'DOWN',
      DOWN: 'UP',
      LEFT: 'RIGHT',
      RIGHT: 'LEFT',
    };
    
    if (opposites[direction as keyof typeof opposites] !== newDirection) {
      setDirection(newDirection);
      nextDirectionRef.current = newDirection;
    }
  };

  // Game loop
  useEffect(() => {
    if (gameStarted && !gameOver && !isPaused) {
      gameLoopRef.current = setInterval(moveSnake, INITIAL_SPEED);
    }

    return () => {
      if (gameLoopRef.current) {
        clearInterval(gameLoopRef.current);
      }
    };
  }, [gameStarted, gameOver, isPaused, moveSnake]);

  // Draw game
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw grid
    ctx.strokeStyle = '#222';
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL_SIZE, 0);
      ctx.lineTo(i * CELL_SIZE, GRID_SIZE * CELL_SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * CELL_SIZE);
      ctx.lineTo(GRID_SIZE * CELL_SIZE, i * CELL_SIZE);
      ctx.stroke();
    }

    // Draw snake
    snake.forEach((segment: Position, index: number) => {
      ctx.fillStyle = index === 0 ? '#0f0' : '#0a0';
      ctx.fillRect(segment.x * CELL_SIZE + 1, segment.y * CELL_SIZE + 1, CELL_SIZE - 2, CELL_SIZE - 2);
    });

    // Draw food
    ctx.fillStyle = '#f00';
    ctx.fillRect(food.x * CELL_SIZE + 1, food.y * CELL_SIZE + 1, CELL_SIZE - 2, CELL_SIZE - 2);
  }, [snake, food]);

  const handleRestart = () => {
    setSnake([{ x: 10, y: 10 }]);
    setDirection('RIGHT');
    nextDirectionRef.current = 'RIGHT';
    setFood({ x: 15, y: 15 });
    setScore(0);
    setGameOver(false);
    setGameStarted(true);
    setIsPaused(false);
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-center justify-between w-full max-w-md">
        <div className="text-lg font-bold">Score: {score}</div>
        {address && (
          <div className="text-sm text-gray-600">
            {address.slice(0, 6)}...{address.slice(-4)}
          </div>
        )}
      </div>

      <canvas
        ref={canvasRef}
        width={GRID_SIZE * CELL_SIZE}
        height={GRID_SIZE * CELL_SIZE}
        className="border-2 border-gray-300 rounded-lg touch-none"
        style={{ maxWidth: '100%', height: 'auto' }}
      />

      {!gameStarted && (
        <div className="text-center space-y-4">
          <p className="text-lg mb-2">Ready to Play?</p>
          <p className="text-sm text-gray-600 hidden md:block">Use Arrow Keys or WASD to move</p>
          <p className="text-sm text-gray-600 md:hidden">Use the control buttons to move</p>
          <button
            type="button"
            onClick={() => setGameStarted(true)}
            className="px-8 py-4 bg-green-600 text-white text-lg font-bold rounded-lg hover:bg-green-700 active:bg-green-800 transition-colors shadow-lg"
          >
            Start Game
          </button>
        </div>
      )}

      {gameOver && (
        <div className="text-center">
          <p className="text-2xl font-bold mb-4 text-red-600">Game Over!</p>
          <p className="text-lg mb-4">Final Score: {score}</p>
          <button
            type="button"
            onClick={handleRestart}
            className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
          >
            Play Again
          </button>
        </div>
      )}

      {gameStarted && !gameOver && isPaused && (
        <div className="text-center">
          <p className="text-xl font-bold">Paused</p>
          <p className="text-sm text-gray-600">Press Space to Resume</p>
        </div>
      )}

      {/* Mobile Control Buttons */}
      {isMobile && gameStarted && !gameOver && (
        <div className="flex flex-col items-center gap-3 mt-6">
          <button
            type="button"
            onClick={() => handleDirectionChange('UP')}
            className="w-16 h-16 bg-green-600 hover:bg-green-700 active:bg-green-800 text-white rounded-lg font-bold text-2xl shadow-lg transition-colors flex items-center justify-center"
            aria-label="Move Up"
          >
            ▲
          </button>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => handleDirectionChange('LEFT')}
              className="w-16 h-16 bg-green-600 hover:bg-green-700 active:bg-green-800 text-white rounded-lg font-bold text-2xl shadow-lg transition-colors flex items-center justify-center"
              aria-label="Move Left"
            >
              ◄
            </button>
            <button
              type="button"
              onClick={() => handleDirectionChange('DOWN')}
              className="w-16 h-16 bg-green-600 hover:bg-green-700 active:bg-green-800 text-white rounded-lg font-bold text-2xl shadow-lg transition-colors flex items-center justify-center"
              aria-label="Move Down"
            >
              ▼
            </button>
            <button
              type="button"
              onClick={() => handleDirectionChange('RIGHT')}
              className="w-16 h-16 bg-green-600 hover:bg-green-700 active:bg-green-800 text-white rounded-lg font-bold text-2xl shadow-lg transition-colors flex items-center justify-center"
              aria-label="Move Right"
            >
              ►
            </button>
          </div>
        </div>
      )}

      <div className="text-center text-sm text-gray-600 max-w-md mt-4">
        <p className="font-semibold mb-2">Controls:</p>
        <p className="hidden md:block">Desktop: Arrow Keys or WASD, Space to Pause</p>
        <p className="md:hidden">Mobile: Use buttons above to control snake</p>
      </div>
    </div>
  );
}
