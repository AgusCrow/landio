'use client';

import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';

interface UseSocketOptions {
  autoConnect?: boolean;
}

export function useSocket(url: string = '', options: UseSocketOptions = {}) {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<any>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Initialize socket connection
    socketRef.current = io(url, {
      autoConnect: options.autoConnect || false,
      transports: ['websocket', 'polling']
    });

    const socket = socketRef.current;

    // Connection events
    socket.on('connect', () => {
      setIsConnected(true);
      console.log('Connected to server');
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
      console.log('Disconnected from server');
    });

    // Message handling
    socket.on('message', (data) => {
      setLastMessage(data);
    });

    // Error handling
    socket.on('error', (error) => {
      console.error('Socket error:', error);
    });

    // Cleanup on unmount
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [url, options.autoConnect]);

  // Game-specific event handlers
  const createGame = (playerName: string) => {
    if (socketRef.current) {
      socketRef.current.emit('createGame', { playerName });
    }
  };

  const joinGame = (gameCode: string, playerName: string) => {
    if (socketRef.current) {
      socketRef.current.emit('joinGame', { gameCode, playerName });
    }
  };

  const playerMove = (direction: 'up' | 'down' | 'left' | 'right') => {
    if (socketRef.current) {
      socketRef.current.emit('playerMove', { direction });
    }
  };

  const captureTerritory = () => {
    if (socketRef.current) {
      socketRef.current.emit('captureTerritory');
    }
  };

  const requestGameState = () => {
    if (socketRef.current) {
      socketRef.current.emit('requestGameState');
    }
  };

  // Event subscription helpers
  const onGameCreated = (callback: (data: any) => void) => {
    if (socketRef.current) {
      socketRef.current.on('gameCreated', callback);
    }
  };

  const onGameJoined = (callback: (data: any) => void) => {
    if (socketRef.current) {
      socketRef.current.on('gameJoined', callback);
    }
  };

  const onGameUpdated = (callback: (data: any) => void) => {
    if (socketRef.current) {
      socketRef.current.on('gameUpdated', callback);
    }
  };

  const onPlayerJoined = (callback: (data: any) => void) => {
    if (socketRef.current) {
      socketRef.current.on('playerJoined', callback);
    }
  };

  const onPlayerLeft = (callback: (data: any) => void) => {
    if (socketRef.current) {
      socketRef.current.on('playerLeft', callback);
    }
  };

  const onGameEnded = (callback: (data: any) => void) => {
    if (socketRef.current) {
      socketRef.current.on('gameEnded', callback);
    }
  };

  const onError = (callback: (data: any) => void) => {
    if (socketRef.current) {
      socketRef.current.on('error', callback);
    }
  };

  // Remove event listeners
  const off = (event: string, callback?: (...args: any[]) => void) => {
    if (socketRef.current) {
      socketRef.current.off(event, callback);
    }
  };

  // Connect manually
  const connect = () => {
    if (socketRef.current) {
      socketRef.current.connect();
    }
  };

  // Disconnect manually
  const disconnect = () => {
    if (socketRef.current) {
      socketRef.current.disconnect();
    }
  };

  return {
    socket: socketRef.current,
    isConnected,
    lastMessage,
    connect,
    disconnect,
    createGame,
    joinGame,
    playerMove,
    captureTerritory,
    requestGameState,
    onGameCreated,
    onGameJoined,
    onGameUpdated,
    onPlayerJoined,
    onPlayerLeft,
    onGameEnded,
    onError,
    off
  };
}