import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const { gameCode, playerName } = await request.json();
    
    if (!gameCode || !playerName || !playerName.trim()) {
      return NextResponse.json(
        { error: 'Game code and player name are required' },
        { status: 400 }
      );
    }

    // Find game by code
    const game = await db.game.findUnique({
      where: { code: gameCode.toUpperCase() },
      include: { players: true }
    });

    if (!game) {
      return NextResponse.json(
        { error: 'Game not found' },
        { status: 404 }
      );
    }

    if (game.players.length >= game.maxPlayers) {
      return NextResponse.json(
        { error: 'Game is full' },
        { status: 400 }
      );
    }

    if (game.isFinished) {
      return NextResponse.json(
        { error: 'Game has already finished' },
        { status: 400 }
      );
    }

    // Player colors
    const playerColors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FECA57', '#FF9FF3', '#54A0FF', '#5F27CD'];
    const playerColor = playerColors[game.players.length];

    // Add player to game
    const updatedGame = await db.game.update({
      where: { id: game.id },
      data: {
        players: {
          create: {
            name: playerName.trim(),
            color: playerColor,
            x: Math.floor(Math.random() * (game.canvasWidth / game.gridSize)) * game.gridSize,
            y: Math.floor(Math.random() * (game.canvasHeight / game.gridSize)) * game.gridSize,
            direction: 'right',
            isDrawing: false,
            isAlive: true,
            score: 0
          }
        }
      },
      include: {
        players: true
      }
    });

    return NextResponse.json({
      success: true,
      game: updatedGame
    });

  } catch (error) {
    console.error('Error joining game:', error);
    return NextResponse.json(
      { error: 'Failed to join game' },
      { status: 500 }
    );
  }
}