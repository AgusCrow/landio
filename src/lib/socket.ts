import { Server } from 'socket.io';
import { GameLogic, type Game, type Player } from './game-logic';

interface GameSession {
  game: Game;
  gameLogic: GameLogic;
  players: Map<string, string>; // socketId -> playerId
}

const gameSessions = new Map<string, GameSession>();

export const setupSocket = (io: Server) => {
  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    
    // Handle game creation
    socket.on('createGame', (data: { playerName: string }) => {
      try {
        const gameCode = Math.random().toString(36).substring(2, 8).toUpperCase();
        const newGame: Game = {
          id: Math.random().toString(36).substring(2, 9),
          code: gameCode,
          players: [],
          maxPlayers: 8,
          isStarted: true,
          isFinished: false,
          gridSize: 20,
          canvasWidth: 800,
          canvasHeight: 600
        };
        
        const gameLogic = new GameLogic(newGame);
        const { game: gameWithPlayer, playerId } = gameLogic.addPlayer(
          data.playerName, 
          ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FECA57', '#FF9FF3', '#54A0FF', '#5F27CD'][0]
        );
        
        gameLogic.updateGameState(gameWithPlayer);
        
        const session: GameSession = {
          game: gameWithPlayer,
          gameLogic,
          players: new Map([[socket.id, playerId]])
        };
        
        gameSessions.set(gameCode, session);
        
        // Join socket room
        socket.join(gameCode);
        
        socket.emit('gameCreated', {
          game: gameWithPlayer,
          playerId,
          gameCode
        });
        
        console.log('Game created:', gameCode, 'by player:', data.playerName);
      } catch (error) {
        socket.emit('error', { message: 'Failed to create game' });
      }
    });
    
    // Handle joining game
    socket.on('joinGame', (data: { gameCode: string; playerName: string }) => {
      try {
        const session = gameSessions.get(data.gameCode.toUpperCase());
        
        if (!session) {
          socket.emit('error', { message: 'Game not found' });
          return;
        }
        
        if (session.game.players.length >= session.game.maxPlayers) {
          socket.emit('error', { message: 'Game is full' });
          return;
        }
        
        const playerColor = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FECA57', '#FF9FF3', '#54A0FF', '#5F27CD'][session.game.players.length];
        const { game: updatedGame, playerId } = session.gameLogic.addPlayer(data.playerName, playerColor);
        
        session.gameLogic.updateGameState(updatedGame);
        session.game = updatedGame;
        session.players.set(socket.id, playerId);
        
        // Join socket room
        socket.join(data.gameCode.toUpperCase());
        
        socket.emit('gameJoined', {
          game: updatedGame,
          playerId
        });
        
        // Notify other players
        socket.to(data.gameCode.toUpperCase()).emit('playerJoined', {
          game: updatedGame,
          newPlayer: updatedGame.players[updatedGame.players.length - 1]
        });
        
        console.log('Player joined:', data.playerName, 'to game:', data.gameCode);
      } catch (error) {
        socket.emit('error', { message: 'Failed to join game' });
      }
    });
    
    // Handle player movement
    socket.on('playerMove', (data: { direction: 'up' | 'down' | 'left' | 'right' }) => {
      try {
        // Find which game this player is in
        for (const [gameCode, session] of gameSessions.entries()) {
          const playerId = session.players.get(socket.id);
          if (playerId) {
            const updatedGame = session.gameLogic.changeDirection(playerId, data.direction);
            session.gameLogic.updateGameState(updatedGame);
            session.game = updatedGame;
            
            // Broadcast to all players in the game
            io.to(gameCode).emit('gameUpdated', { game: updatedGame });
            break;
          }
        }
      } catch (error) {
        socket.emit('error', { message: 'Failed to process move' });
      }
    });
    
    // Handle territory capture
    socket.on('captureTerritory', () => {
      try {
        // Find which game this player is in
        for (const [gameCode, session] of gameSessions.entries()) {
          const playerId = session.players.get(socket.id);
          if (playerId) {
            let updatedGame = session.gameLogic.stopDrawingAndCapture(playerId);
            updatedGame = session.gameLogic.checkCollisions();
            
            // Check if game should end
            if (session.gameLogic.checkGameEnd()) {
              updatedGame = {
                ...updatedGame,
                isFinished: true
              };
            }
            
            session.gameLogic.updateGameState(updatedGame);
            session.game = updatedGame;
            
            // Broadcast to all players in the game
            io.to(gameCode).emit('gameUpdated', { game: updatedGame });
            
            if (updatedGame.isFinished) {
              const winner = session.gameLogic.getWinner();
              io.to(gameCode).emit('gameEnded', { winner });
            }
            break;
          }
        }
      } catch (error) {
        socket.emit('error', { message: 'Failed to capture territory' });
      }
    });
    
    // Handle game state updates (for continuous movement)
    socket.on('requestGameState', () => {
      try {
        // Find which game this player is in
        for (const [gameCode, session] of gameSessions.entries()) {
          const playerId = session.players.get(socket.id);
          if (playerId) {
            // Move player and check collisions
            let updatedGame = session.gameLogic.movePlayer(playerId);
            updatedGame = session.gameLogic.checkCollisions();
            
            // Check if game should end
            if (session.gameLogic.checkGameEnd()) {
              updatedGame = {
                ...updatedGame,
                isFinished: true
              };
            }
            
            session.gameLogic.updateGameState(updatedGame);
            session.game = updatedGame;
            
            // Broadcast to all players in the game
            io.to(gameCode).emit('gameUpdated', { game: updatedGame });
            
            if (updatedGame.isFinished) {
              const winner = session.gameLogic.getWinner();
              io.to(gameCode).emit('gameEnded', { winner });
            }
            break;
          }
        }
      } catch (error) {
        socket.emit('error', { message: 'Failed to update game state' });
      }
    });
    
    // Handle disconnect
    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
      
      // Remove player from any game they were in
      for (const [gameCode, session] of gameSessions.entries()) {
        const playerId = session.players.get(socket.id);
        if (playerId) {
          const updatedGame = session.gameLogic.removePlayer(playerId);
          session.gameLogic.updateGameState(updatedGame);
          session.game = updatedGame;
          session.players.delete(socket.id);
          
          // Notify other players
          socket.to(gameCode).emit('playerLeft', {
            game: updatedGame,
            playerId
          });
          
          // If game is empty, remove it
          if (session.players.size === 0) {
            gameSessions.delete(gameCode);
            console.log('Game removed:', gameCode);
          }
          
          break;
        }
      }
    });
    
    // Send welcome message
    socket.emit('message', {
      text: 'Welcome to Land.io!',
      senderId: 'system',
      timestamp: new Date().toISOString(),
    });
  });
};

// Helper function to get game session (for testing)
export const getGameSession = (gameCode: string): GameSession | undefined => {
  return gameSessions.get(gameCode.toUpperCase());
};