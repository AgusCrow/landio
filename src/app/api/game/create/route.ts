import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const { playerName } = await request.json();
    
    if (!playerName || !playerName.trim()) {
      return NextResponse.json(
        { error: 'Player name is required' },
        { status: 400 }
      );
    }

    // Generate unique game code
    const gameCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    
    // Create game in database
    const game = await db.game.create({
      data: {
        code: gameCode,
        maxPlayers: 8,
        isStarted: true,
        gridSize: 20,
        canvasWidth: 800,
        canvasHeight: 600,
        players: {
          create: {
            name: playerName.trim(),
            color: '#FF6B6B',
            x: Math.floor(Math.random() * (800 / 20)) * 20,
            y: Math.floor(Math.random() * (600 / 20)) * 20,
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
      game,
      gameCode
    });

  } catch (error) {
    console.error('Error creating game:', error);
    return NextResponse.json(
      { error: 'Failed to create game' },
      { status: 500 }
    );
  }
}