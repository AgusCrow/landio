export interface Position {
  x: number;
  y: number;
}

export interface Player {
  id: string;
  name: string;
  x: number;
  y: number;
  color: string;
  direction: 'up' | 'down' | 'left' | 'right';
  isDrawing: boolean;
  trail: Position[];
  territory: Position[];
  isAlive: boolean;
  score: number;
}

export interface Game {
  id: string;
  code: string;
  players: Player[];
  maxPlayers: number;
  isStarted: boolean;
  isFinished: boolean;
  gridSize: number;
  canvasWidth: number;
  canvasHeight: number;
}

export class GameLogic {
  private game: Game;
  private readonly GRID_SIZE: number;
  private readonly CANVAS_WIDTH: number;
  private readonly CANVAS_HEIGHT: number;

  constructor(game: Game) {
    this.game = game;
    this.GRID_SIZE = game.gridSize;
    this.CANVAS_WIDTH = game.canvasWidth;
    this.CANVAS_HEIGHT = game.canvasHeight;
  }

  // Move a player based on their direction
  movePlayer(playerId: string): Game {
    const updatedPlayers = this.game.players.map(player => {
      if (player.id === playerId && player.isAlive) {
        let newX = player.x;
        let newY = player.y;

        // Move player based on direction
        switch (player.direction) {
          case 'up': newY -= this.GRID_SIZE; break;
          case 'down': newY += this.GRID_SIZE; break;
          case 'left': newX -= this.GRID_SIZE; break;
          case 'right': newX += this.GRID_SIZE; break;
        }

        // Wrap around screen
        if (newX < 0) newX = this.CANVAS_WIDTH - this.GRID_SIZE;
        if (newX >= this.CANVAS_WIDTH) newX = 0;
        if (newY < 0) newY = this.CANVAS_HEIGHT - this.GRID_SIZE;
        if (newY >= this.CANVAS_HEIGHT) newY = 0;

        const newTrail = player.isDrawing ? [...player.trail, { x: player.x, y: player.y }] : player.trail;

        return {
          ...player,
          x: newX,
          y: newY,
          trail: newTrail
        };
      }
      return player;
    });

    return {
      ...this.game,
      players: updatedPlayers
    };
  }

  // Change player direction
  changeDirection(playerId: string, direction: 'up' | 'down' | 'left' | 'right'): Game {
    const updatedPlayers = this.game.players.map(player => {
      if (player.id === playerId && player.isAlive) {
        // Prevent going back into own trail
        const oppositeDirections = {
          up: 'down',
          down: 'up',
          left: 'right',
          right: 'left'
        };
        
        if (direction !== oppositeDirections[player.direction]) {
          return {
            ...player,
            direction,
            isDrawing: true
          };
        }
      }
      return player;
    });

    return {
      ...this.game,
      players: updatedPlayers
    };
  }

  // Start drawing trail
  startDrawing(playerId: string): Game {
    const updatedPlayers = this.game.players.map(player => {
      if (player.id === playerId && player.isAlive) {
        return {
          ...player,
          isDrawing: true
        };
      }
      return player;
    });

    return {
      ...this.game,
      players: updatedPlayers
    };
  }

  // Stop drawing and try to capture territory
  stopDrawingAndCapture(playerId: string): Game {
    const player = this.game.players.find(p => p.id === playerId);
    if (!player || !player.isAlive || player.trail.length < 3) {
      return this.game;
    }

    // Check if trail forms a closed shape (simplified check)
    const capturedArea = this.calculateCapturedArea(player);
    
    const updatedPlayers = this.game.players.map(p => {
      if (p.id === playerId) {
        return {
          ...p,
          isDrawing: false,
          trail: [],
          territory: [...p.territory, ...capturedArea],
          score: p.score + capturedArea.length
        };
      }
      return p;
    });

    return {
      ...this.game,
      players: updatedPlayers
    };
  }

  // Calculate captured area (simplified algorithm)
  private calculateCapturedArea(player: Player): Position[] {
    const captured: Position[] = [];
    const trail = player.trail;
    
    if (trail.length < 3) return captured;

    // Simple flood fill algorithm to capture area inside trail
    // This is a simplified version - in a real implementation you'd use proper polygon filling
    const minX = Math.min(...trail.map(p => p.x));
    const maxX = Math.max(...trail.map(p => p.x));
    const minY = Math.min(...trail.map(p => p.y));
    const maxY = Math.max(...trail.map(p => p.y));

    // Check if the area is at least 2x2
    if (maxX - minX >= this.GRID_SIZE && maxY - minY >= this.GRID_SIZE) {
      // Add some cells as captured (simplified)
      for (let x = minX + this.GRID_SIZE; x < maxX; x += this.GRID_SIZE) {
        for (let y = minY + this.GRID_SIZE; y < maxY; y += this.GRID_SIZE) {
          if (this.isPointInPolygon({ x, y }, trail)) {
            captured.push({ x, y });
          }
        }
      }
    }

    return captured;
  }

  // Check if point is inside polygon (ray casting algorithm)
  private isPointInPolygon(point: Position, polygon: Position[]): boolean {
    let inside = false;
    
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      if (((polygon[i].y > point.y) !== (polygon[j].y > point.y)) &&
          (point.x < (polygon[j].x - polygon[i].x) * (point.y - polygon[i].y) / (polygon[j].y - polygon[i].y) + polygon[i].x)) {
        inside = !inside;
      }
    }
    
    return inside;
  }

  // Check collisions with other players' trails
  checkCollisions(): Game {
    const updatedPlayers = this.game.players.map(player => {
      if (!player.isAlive) return player;

      // Check collision with other players' trails
      for (const otherPlayer of this.game.players) {
        if (otherPlayer.id === player.id || !otherPlayer.isAlive) continue;

        // Check if player stepped on other player's trail
        const steppedOnTrail = otherPlayer.trail.some(trailPoint => 
          trailPoint.x === player.x && trailPoint.y === player.y
        );

        if (steppedOnTrail) {
          return {
            ...player,
            isAlive: false,
            isDrawing: false,
            trail: []
          };
        }
      }

      // Check collision with own trail (only if not at the start of trail)
      if (player.trail.length > 2) {
        const steppedOnOwnTrail = player.trail.slice(0, -1).some(trailPoint => 
          trailPoint.x === player.x && trailPoint.y === player.y
        );

        if (steppedOnOwnTrail) {
          return {
            ...player,
            isAlive: false,
            isDrawing: false,
            trail: []
          };
        }
      }

      return player;
    });

    return {
      ...this.game,
      players: updatedPlayers
    };
  }

  // Add a new player to the game
  addPlayer(name: string, color: string): { game: Game; playerId: string } {
    if (this.game.players.length >= this.game.maxPlayers) {
      throw new Error('Game is full');
    }

    const playerId = Math.random().toString(36).substring(2, 9);
    const newPlayer: Player = {
      id: playerId,
      name,
      x: Math.floor(Math.random() * (this.CANVAS_WIDTH / this.GRID_SIZE)) * this.GRID_SIZE,
      y: Math.floor(Math.random() * (this.CANVAS_HEIGHT / this.GRID_SIZE)) * this.GRID_SIZE,
      color,
      direction: 'right',
      isDrawing: false,
      trail: [],
      territory: [],
      isAlive: true,
      score: 0
    };

    const updatedGame = {
      ...this.game,
      players: [...this.game.players, newPlayer]
    };

    return { game: updatedGame, playerId };
  }

  // Remove a player from the game
  removePlayer(playerId: string): Game {
    const updatedPlayers = this.game.players.filter(player => player.id !== playerId);
    
    return {
      ...this.game,
      players: updatedPlayers
    };
  }

  // Get current game state
  getGameState(): Game {
    return { ...this.game };
  }

  // Update game state
  updateGameState(newGame: Game): void {
    this.game = newGame;
  }

  // Check if game should end
  checkGameEnd(): boolean {
    const alivePlayers = this.game.players.filter(p => p.isAlive);
    return alivePlayers.length <= 1;
  }

  // Get winner
  getWinner(): Player | null {
    const alivePlayers = this.game.players.filter(p => p.isAlive);
    if (alivePlayers.length === 1) {
      return alivePlayers[0];
    }
    
    // If no one is alive, return player with highest score
    return this.game.players.reduce((prev, current) => 
      (prev.score > current.score) ? prev : current
    );
  }
}