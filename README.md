# Land.io - Multiplayer Territory Game

A multiplayer .io game similar to land-io where players capture territory by closing boxes while avoiding other players' trails.

## Features

- **Multiplayer Support**: Up to 8 players per game
- **Game Codes**: Create games with unique codes for friends to join
- **Territory Capture**: Close boxes to capture territory (minimum 2x2 area)
- **Combat System**: Stepping on another player's trail kills them
- **Real-time Gameplay**: Smooth real-time multiplayer experience
- **Responsive Design**: Works on desktop and mobile devices

## How to Play

1. **Create or Join a Game**
   - Click "Create Game" to start a new game and get a game code
   - Click "Join Game" and enter an existing game code

2. **Game Controls**
   - Use WASD or Arrow Keys to move your character
   - You cannot move backwards (180° turns)

3. **Game Rules**
   - Move around the grid to create trails
   - Close boxes by returning to your trail (minimum 2x2 area)
   - Capturing territory earns you points
   - Stepping on another player's trail kills them
   - Stepping on your own trail (except when closing boxes) kills you
   - Last player alive wins

4. **Strategy Tips**
   - Plan your moves carefully to avoid getting trapped
   - Try to corner other players by cutting off their escape routes
   - Capture small areas frequently for steady points
   - Watch out for other players' trails!

## Installation

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn

### Setup
1. Clone the repository:
```bash
git clone https://github.com/AgusCrow/landio.git
cd landio
```

2. Install dependencies:
```bash
npm install
```

3. Start the server:
```bash
npm start
```

4. Open your browser and go to `http://localhost:3000`

### Development Mode
For development with auto-restart:
```bash
npm run dev
```

## Technical Details

### Architecture
- **Backend**: Node.js with Express and Socket.io
- **Frontend**: Vanilla JavaScript with HTML5 Canvas
- **Real-time Communication**: WebSocket via Socket.io

### Game Mechanics
- Grid-based movement system
- Trail detection and collision system
- Territory capture algorithm
- Real-time state synchronization

### Server Configuration
- Default port: 3000 (can be changed with PORT environment variable)
- Maximum players per game: 8
- Minimum players to start: 1
- Game speed: 100ms update interval

## File Structure

```
landio/
├── server.js           # Game server and socket.io logic
├── package.json        # Project dependencies and scripts
├── public/
│   ├── index.html      # Main game interface
│   ├── style.css       # Game styling
│   └── game.js         # Client-side game logic
└── README.md           # This file
```

## Dependencies

- **express**: Web server framework
- **socket.io**: Real-time bidirectional event-based communication
- **uuid**: Generate unique identifiers
- **nodemon**: Development tool for auto-restarting server (dev dependency)

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - feel free to use and modify for your own projects!

## Support

If you encounter any issues or have suggestions, please create an issue in the GitHub repository.

## Future Enhancements

- [ ] Power-ups and special abilities
- [ ] Different game modes
- [ ] Spectator mode
- [ ] Player statistics and rankings
- [ ] Customizable game settings
- [ ] Mobile touch controls
- [ ] Sound effects and music
- [ ] Multiple maps/arenas

---

Enjoy playing Land.io! 🎮