'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useSocket } from '@/hooks/useSocket';
import type { Game, Player } from '@/lib/game-logic';

export default function Home() {
  const [game, setGame] = useState<Game | null>(null);
  const [playerName, setPlayerName] = useState('');
  const [gameCode, setGameCode] = useState('');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showJoinDialog, setShowJoinDialog] = useState(false);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameLoopRef = useRef<number>();

  const GRID_SIZE = 20;
  const CANVAS_WIDTH = 800;
  const CANVAS_HEIGHT = 600;

  const socket = useSocket(process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3001', {
    autoConnect: false
  });

  // Initialize socket connection
  useEffect(() => {
    socket.connect();
    
    // Set up event listeners
    socket.onGameCreated((data: { game: Game; playerId: string; gameCode: string }) => {
      setGame(data.game);
      setMyPlayerId(data.playerId);
      setShowCreateDialog(false);
      setIsConnecting(false);
      startGameLoop();
    });

    socket.onGameJoined((data: { game: Game; playerId: string }) => {
      setGame(data.game);
      setMyPlayerId(data.playerId);
      setShowJoinDialog(false);
      setIsConnecting(false);
      startGameLoop();
    });

    socket.onGameUpdated((data: { game: Game }) => {
      setGame(data.game);
    });

    socket.onPlayerJoined((data: { game: Game; newPlayer: Player }) => {
      setGame(data.game);
    });

    socket.onPlayerLeft((data: { game: Game; playerId: string }) => {
      setGame(data.game);
    });

    socket.onGameEnded((data: { winner: Player }) => {
      if (game) {
        setGame({
          ...game,
          isFinished: true
        });
      }
    });

    socket.onError((data: { message: string }) => {
      setError(data.message);
      setIsConnecting(false);
    });

    return () => {
      socket.disconnect();
      if (gameLoopRef.current) {
        cancelAnimationFrame(gameLoopRef.current);
      }
    };
  }, [socket]);

  const createGame = () => {
    if (!playerName.trim()) return;
    
    setIsConnecting(true);
    setError(null);
    socket.createGame(playerName.trim());
  };

  const joinGame = () => {
    if (!playerName.trim() || !gameCode.trim()) return;
    
    setIsConnecting(true);
    setError(null);
    socket.joinGame(gameCode.trim().toUpperCase(), playerName.trim());
  };

  const startGameLoop = () => {
    if (gameLoopRef.current) {
      cancelAnimationFrame(gameLoopRef.current);
    }
    
    const gameLoop = () => {
      if (game && myPlayerId && !game.isFinished) {
        // Request game state update from server
        socket.requestGameState();
      }
      renderGame();
      gameLoopRef.current = requestAnimationFrame(gameLoop);
    };
    
    gameLoopRef.current = requestAnimationFrame(gameLoop);
  };

  const renderGame = () => {
    const canvas = canvasRef.current;
    if (!canvas || !game) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Clear canvas
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    
    // Draw grid
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    for (let x = 0; x <= CANVAS_WIDTH; x += GRID_SIZE) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= CANVAS_HEIGHT; y += GRID_SIZE) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
      ctx.stroke();
    }
    
    // Draw players
    game.players.forEach(player => {
      if (!player.isAlive) return;
      
      // Draw territory
      ctx.fillStyle = player.color + '40';
      player.territory.forEach(cell => {
        ctx.fillRect(cell.x, cell.y, GRID_SIZE, GRID_SIZE);
      });
      
      // Draw trail
      if (player.trail.length > 0) {
        ctx.strokeStyle = player.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        player.trail.forEach((point, index) => {
          if (index === 0) {
            ctx.moveTo(point.x + GRID_SIZE/2, point.y + GRID_SIZE/2);
          } else {
            ctx.lineTo(point.x + GRID_SIZE/2, point.y + GRID_SIZE/2);
          }
        });
        ctx.stroke();
      }
      
      // Draw player
      ctx.fillStyle = player.color;
      ctx.fillRect(player.x + 2, player.y + 2, GRID_SIZE - 4, GRID_SIZE - 4);
      
      // Draw player name and score
      ctx.fillStyle = 'white';
      ctx.font = '12px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(`${player.name} (${player.score})`, player.x + GRID_SIZE/2, player.y - 5);
    });
    
    // Draw game over screen
    if (game.isFinished) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      
      ctx.fillStyle = 'white';
      ctx.font = 'bold 48px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('¡Juego Terminado!', CANVAS_WIDTH/2, CANVAS_HEIGHT/2 - 50);
      
      // Find winner (player with highest score)
      const winner = game.players.reduce((prev, current) => 
        (prev.score > current.score) ? prev : current
      );
      
      if (winner) {
        ctx.font = 'bold 24px Arial';
        ctx.fillText(`Ganador: ${winner.name}`, CANVAS_WIDTH/2, CANVAS_HEIGHT/2 + 20);
        ctx.fillText(`Puntuación: ${winner.score}`, CANVAS_WIDTH/2, CANVAS_HEIGHT/2 + 60);
      }
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (!game || !myPlayerId || !socket.isConnected) return;
    
    const player = game.players.find(p => p.id === myPlayerId);
    if (!player || !player.isAlive || game.isFinished) return;
    
    switch (e.key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        socket.playerMove('up');
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        socket.playerMove('down');
        break;
      case 'ArrowLeft':
      case 'a':
      case 'A':
        socket.playerMove('left');
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        socket.playerMove('right');
        break;
      case ' ':
        e.preventDefault();
        socket.captureTerritory();
        break;
    }
  };

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [game, myPlayerId, socket.isConnected]);

  const resetGame = () => {
    setGame(null);
    setMyPlayerId(null);
    setError(null);
    if (gameLoopRef.current) {
      cancelAnimationFrame(gameLoopRef.current);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-8 p-4 bg-gray-900">
      <div className="relative w-24 h-24 md:w-32 md:h-32">
        <img
          src="/logo.svg"
          alt="Z.ai Logo"
          className="w-full h-full object-contain"
        />
      </div>
      
      <h1 className="text-4xl font-bold text-white mb-8">Land.io</h1>
      
      {error && (
        <div className="bg-red-600 text-white px-4 py-2 rounded-lg">
          {error}
        </div>
      )}
      
      {!game ? (
        <div className="flex gap-4">
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button className="bg-green-600 hover:bg-green-700 text-white px-8 py-3 text-lg">
                Crear Partida
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Crear Nueva Partida</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Tu Nombre</label>
                  <Input
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Ingresa tu nombre"
                    className="w-full"
                    disabled={isConnecting}
                  />
                </div>
                <Button 
                  onClick={createGame}
                  disabled={!playerName.trim() || isConnecting}
                  className="w-full bg-green-600 hover:bg-green-700"
                >
                  {isConnecting ? 'Creando...' : 'Crear Partida'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
          
          <Dialog open={showJoinDialog} onOpenChange={setShowJoinDialog}>
            <DialogTrigger asChild>
              <Button className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 text-lg">
                Unirse a Partida
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Unirse a Partida</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Tu Nombre</label>
                  <Input
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Ingresa tu nombre"
                    className="w-full"
                    disabled={isConnecting}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Código de Partida</label>
                  <Input
                    value={gameCode}
                    onChange={(e) => setGameCode(e.target.value.toUpperCase())}
                    placeholder="Ingresa el código"
                    className="w-full"
                    maxLength={6}
                    disabled={isConnecting}
                  />
                </div>
                <Button 
                  onClick={joinGame}
                  disabled={!playerName.trim() || !gameCode.trim() || isConnecting}
                  className="w-full bg-blue-600 hover:bg-blue-700"
                >
                  {isConnecting ? 'Uniéndose...' : 'Unirse a Partida'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4">
          <div className="flex gap-4 items-center">
            <Badge variant="outline" className="text-white border-white">
              Código: {game.code}
            </Badge>
            <Badge variant="outline" className="text-white border-white">
              Jugadores: {game.players.length}/{game.maxPlayers}
            </Badge>
            <Badge variant="outline" className={socket.isConnected ? "text-green-400 border-green-400" : "text-red-400 border-red-400"}>
              {socket.isConnected ? "Conectado" : "Desconectado"}
            </Badge>
            {game.isFinished && (
              <Badge variant="destructive" className="bg-red-600">
                Juego Terminado
              </Badge>
            )}
          </div>
          
          <div className="relative">
            <canvas
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              className="border-2 border-gray-600 rounded-lg"
            />
          </div>
          
          <Card className="bg-gray-800 border-gray-700">
            <CardHeader>
              <CardTitle className="text-white">Controles</CardTitle>
            </CardHeader>
            <CardContent className="text-gray-300">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <strong>Movimiento:</strong><br/>
                  WASD o Flechas
                </div>
                <div>
                  <strong>Capturar Territorio:</strong><br/>
                  Espacio
                </div>
              </div>
              <div className="mt-4 text-xs text-gray-400">
                <p>• Muere si pisas la línea de otro jugador</p>
                <p>• Muere si pisas tu propia línea</p>
                <p>• Captura territorio cerrando áreas mínimas de 2x2</p>
              </div>
            </CardContent>
          </Card>
          
          <div className="flex gap-4">
            {game.isFinished && (
              <Button 
                onClick={resetGame}
                className="bg-purple-600 hover:bg-purple-700"
              >
                Nueva Partida
              </Button>
            )}
            <Button 
              onClick={resetGame}
              variant="outline"
              className="border-gray-600 text-gray-300 hover:bg-gray-700"
            >
              Salir
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}