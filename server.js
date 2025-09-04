const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(express.static('public'));

// Game state
const games = new Map();
const players = new Map();

// Game configuration
const GAME_CONFIG = {
  MAX_PLAYERS: 8,
  MIN_PLAYERS: 1,
  GRID_SIZE: 50,
  CELL_SIZE: 10,
  GAME_SPEED: 100
};

// Generate a random game code
function generateGameCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

// Create a new game
function createGame() {
  const gameCode = generateGameCode();
  const game = {
    id: gameCode,
    players: new Map(),
    state: 'waiting', // waiting, playing, finished
    grid: Array(GAME_CONFIG.GRID_SIZE).fill().map(() => Array(GAME_CONFIG.GRID_SIZE).fill(0)),
    createdAt: Date.now()
  };
  games.set(gameCode, game);
  return gameCode;
}

// Add player to game
function addPlayerToGame(gameCode, playerData) {
  const game = games.get(gameCode);
  if (!game) return false;
  
  if (game.players.size >= GAME_CONFIG.MAX_PLAYERS) {
    return false;
  }

  const playerId = uuidv4();
  const player = {
    id: playerId,
    name: playerData.name || `Player ${game.players.size + 1}`,
    x: Math.floor(Math.random() * GAME_CONFIG.GRID_SIZE),
    y: Math.floor(Math.random() * GAME_CONFIG.GRID_SIZE),
    direction: 'right',
    trail: [],
    color: `hsl(${Math.random() * 360}, 70%, 50%)`,
    score: 0,
    alive: true,
    gameCode: gameCode
  };

  game.players.set(playerId, player);
  players.set(playerId, player);
  
  return player;
}

// Remove player from game
function removePlayerFromGame(playerId) {
  const player = players.get(playerId);
  if (!player) return;

  const game = games.get(player.gameCode);
  if (game) {
    game.players.delete(playerId);
    if (game.players.size === 0) {
      games.delete(player.gameCode);
    }
  }
  
  players.delete(playerId);
}

// Check collision
function checkCollision(player, x, y) {
  // Check boundaries
  if (x < 0 || x >= GAME_CONFIG.GRID_SIZE || y < 0 || y >= GAME_CONFIG.GRID_SIZE) {
    return true;
  }

  // Check collision with other players' trails
  const game = games.get(player.gameCode);
  for (let [otherPlayerId, otherPlayer] of game.players) {
    if (otherPlayerId !== player.id && otherPlayer.alive) {
      for (let trail of otherPlayer.trail) {
        if (trail.x === x && trail.y === y) {
          return true;
        }
      }
    }
  }

  // Check collision with own trail (except the last position)
  for (let i = 0; i < player.trail.length - 1; i++) {
    if (player.trail[i].x === x && player.trail[i].y === y) {
      return true;
    }
  }

  return false;
}

// Check if a box is closed
function checkBoxClosed(player, x, y) {
  const game = games.get(player.gameCode);
  const trail = [...player.trail, {x, y}];
  
  if (trail.length < 4) return null;

  // Simple box detection - check if we've returned to a previous position
  for (let i = 0; i < trail.length - 3; i++) {
    if (trail[i].x === x && trail[i].y === y) {
      const box = trail.slice(i, trail.length - 1);
      
      // Check if it's at least 2x2
      const minX = Math.min(...box.map(p => p.x));
      const maxX = Math.max(...box.map(p => p.x));
      const minY = Math.min(...box.map(p => p.y));
      const maxY = Math.max(...box.map(p => p.y));
      
      if (maxX - minX >= 1 && maxY - minY >= 1) {
        return box;
      }
    }
  }
  
  return null;
}

// Fill captured area
function fillCapturedArea(game, box, player) {
  const minX = Math.min(...box.map(p => p.x));
  const maxX = Math.max(...box.map(p => p.x));
  const minY = Math.min(...box.map(p => p.y));
  const maxY = Math.max(...box.map(p => p.y));
  
  let area = 0;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (game.grid[y][x] === 0) {
        game.grid[y][x] = player.id;
        area++;
      }
    }
  }
  
  player.score += area;
  return area;
}

// Game loop
function gameLoop() {
  for (let [gameCode, game] of games) {
    if (game.state !== 'playing') continue;

    for (let [playerId, player] of game.players) {
      if (!player.alive) continue;

      // Calculate next position
      let newX = player.x;
      let newY = player.y;

      switch (player.direction) {
        case 'up': newY--; break;
        case 'down': newY++; break;
        case 'left': newX--; break;
        case 'right': newX++; break;
      }

      // Check collision
      if (checkCollision(player, newX, newY)) {
        player.alive = false;
        io.to(gameCode).emit('playerDied', { playerId, playerName: player.name });
        continue;
      }

      // Add current position to trail
      player.trail.push({x: player.x, y: player.y});

      // Check for box closure
      const box = checkBoxClosed(player, newX, newY);
      if (box) {
        const area = fillCapturedArea(game, box, player);
        player.trail = [];
        io.to(gameCode).emit('areaCaptured', { 
          playerId, 
          area, 
          score: player.score,
          box 
        });
      }

      // Update player position
      player.x = newX;
      player.y = newY;

      // Limit trail length
      if (player.trail.length > 100) {
        player.trail.shift();
      }
    }

    // Check if game should end
    const alivePlayers = Array.from(game.players.values()).filter(p => p.alive);
    if (alivePlayers.length <= 1) {
      game.state = 'finished';
      const winner = alivePlayers[0];
      io.to(gameCode).emit('gameEnded', { 
        winner: winner ? { id: winner.id, name: winner.name, score: winner.score } : null 
      });
    }

    // Send game state to all players in the game
    const gameState = {
      players: Array.from(game.players.values()),
      grid: game.grid,
      state: game.state
    };
    io.to(gameCode).emit('gameState', gameState);
  }
}

// Start game loop
setInterval(gameLoop, GAME_CONFIG.GAME_SPEED);

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('Player connected:', socket.id);

  // Create new game
  socket.on('createGame', (data) => {
    const gameCode = createGame();
    socket.join(gameCode);
    
    const player = addPlayerToGame(gameCode, { name: data.playerName });
    socket.playerId = player.id;
    
    socket.emit('gameCreated', { 
      gameCode, 
      playerId: player.id,
      player 
    });
  });

  // Join existing game
  socket.on('joinGame', (data) => {
    const game = games.get(data.gameCode);
    if (!game) {
      socket.emit('joinError', { message: 'Game not found' });
      return;
    }

    if (game.players.size >= GAME_CONFIG.MAX_PLAYERS) {
      socket.emit('joinError', { message: 'Game is full' });
      return;
    }

    socket.join(data.gameCode);
    const player = addPlayerToGame(data.gameCode, { name: data.playerName });
    socket.playerId = player.id;
    
    socket.emit('gameJoined', { 
      gameCode: data.gameCode, 
      playerId: player.id,
      player 
    });

    // Notify other players
    socket.to(data.gameCode).emit('playerJoined', { player });
  });

  // Start game
  socket.on('startGame', () => {
    const player = players.get(socket.playerId);
    if (!player) return;

    const game = games.get(player.gameCode);
    if (!game || game.players.size < GAME_CONFIG.MIN_PLAYERS) return;

    game.state = 'playing';
    io.to(player.gameCode).emit('gameStarted');
  });

  // Player movement
  socket.on('move', (direction) => {
    const player = players.get(socket.playerId);
    if (!player || !player.alive) return;

    // Prevent moving backwards
    const opposites = {
      'up': 'down',
      'down': 'up',
      'left': 'right',
      'right': 'left'
    };
    
    if (opposites[direction] !== player.direction) {
      player.direction = direction;
    }
  });

  // Disconnect
  socket.on('disconnect', () => {
    console.log('Player disconnected:', socket.id);
    if (socket.playerId) {
      removePlayerFromGame(socket.playerId);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Land.io game server running on port ${PORT}`);
});