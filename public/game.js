class LandIOGame {
    constructor() {
        this.socket = io();
        this.playerId = null;
        this.gameCode = null;
        this.playerName = '';
        this.gameState = null;
        this.canvas = null;
        this.ctx = null;
        this.keys = {};
        
        this.initializeElements();
        this.setupEventListeners();
        this.setupSocketListeners();
    }

    initializeElements() {
        // Screens
        this.menuScreen = document.getElementById('menuScreen');
        this.lobbyScreen = document.getElementById('lobbyScreen');
        this.gameScreen = document.getElementById('gameScreen');
        this.gameOverScreen = document.getElementById('gameOverScreen');

        // Menu elements
        this.createGameBtn = document.getElementById('createGameBtn');
        this.joinGameBtn = document.getElementById('joinGameBtn');
        this.nameInput = document.getElementById('nameInput');
        this.joinInput = document.getElementById('joinInput');
        this.playerNameInput = document.getElementById('playerName');
        this.gameCodeInput = document.getElementById('gameCode');
        this.confirmNameBtn = document.getElementById('confirmNameBtn');
        this.confirmJoinBtn = document.getElementById('confirmJoinBtn');

        // Lobby elements
        this.lobbyGameCode = document.getElementById('lobbyGameCode');
        this.playerCount = document.getElementById('playerCount');
        this.playersListContent = document.getElementById('playersListContent');
        this.startGameBtn = document.getElementById('startGameBtn');
        this.leaveGameBtn = document.getElementById('leaveGameBtn');

        // Game elements
        this.gameCanvas = document.getElementById('gameCanvas');
        this.playerScore = document.getElementById('playerScore');
        this.gameStatus = document.getElementById('gameStatus');

        // Game over elements
        this.gameResult = document.getElementById('gameResult');
        this.finalScoresList = document.getElementById('finalScoresList');
        this.playAgainBtn = document.getElementById('playAgainBtn');

        // Initialize canvas
        this.canvas = this.gameCanvas;
        this.ctx = this.canvas.getContext('2d');
    }

    setupEventListeners() {
        // Menu events
        this.createGameBtn.addEventListener('click', () => this.showNameInput('create'));
        this.joinGameBtn.addEventListener('click', () => this.showJoinInput());
        this.confirmNameBtn.addEventListener('click', () => this.handleNameConfirm());
        this.confirmJoinBtn.addEventListener('click', () => this.handleJoinConfirm());

        // Lobby events
        this.startGameBtn.addEventListener('click', () => this.startGame());
        this.leaveGameBtn.addEventListener('click', () => this.leaveGame());

        // Game over events
        this.playAgainBtn.addEventListener('click', () => this.backToMenu());

        // Keyboard events
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
        document.addEventListener('keyup', (e) => this.handleKeyUp(e));

        // Input events
        this.playerNameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleNameConfirm();
        });
        this.gameCodeInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleJoinConfirm();
        });
    }

    setupSocketListeners() {
        this.socket.on('gameCreated', (data) => {
            this.playerId = data.playerId;
            this.gameCode = data.gameCode;
            this.showLobby(data.gameCode, data.player);
        });

        this.socket.on('gameJoined', (data) => {
            this.playerId = data.playerId;
            this.gameCode = data.gameCode;
            this.showLobby(data.gameCode, data.player);
        });

        this.socket.on('joinError', (error) => {
            alert(error.message);
            this.showMenu();
        });

        this.socket.on('playerJoined', (data) => {
            this.updatePlayersList();
        });

        this.socket.on('gameStarted', () => {
            this.startGameplay();
        });

        this.socket.on('gameState', (state) => {
            this.gameState = state;
            this.render();
        });

        this.socket.on('playerDied', (data) => {
            this.showNotification(`${data.playerName} died!`);
        });

        this.socket.on('areaCaptured', (data) => {
            this.showNotification(`Area captured! +${data.area} points`);
            if (data.playerId === this.playerId) {
                this.playerScore.textContent = data.score;
            }
        });

        this.socket.on('gameEnded', (data) => {
            this.showGameOver(data.winner);
        });
    }

    showNameInput(action) {
        this.menuScreen.style.display = 'none';
        this.nameInput.style.display = 'block';
        this.playerNameInput.focus();
        this.nameInput.dataset.action = action;
    }

    showJoinInput() {
        this.menuScreen.style.display = 'none';
        this.joinInput.style.display = 'block';
        this.gameCodeInput.focus();
    }

    handleNameConfirm() {
        const name = this.playerNameInput.value.trim();
        if (!name) {
            alert('Please enter your name');
            return;
        }

        this.playerName = name;
        const action = this.nameInput.dataset.action;

        if (action === 'create') {
            this.socket.emit('createGame', { playerName: name });
        }

        this.nameInput.style.display = 'none';
        this.playerNameInput.value = '';
    }

    handleJoinConfirm() {
        const gameCode = this.gameCodeInput.value.trim().toUpperCase();
        const name = this.playerNameInput.value.trim();

        if (!gameCode) {
            alert('Please enter a game code');
            return;
        }

        if (!name) {
            alert('Please enter your name');
            return;
        }

        this.playerName = name;
        this.socket.emit('joinGame', { gameCode, playerName: name });
    }

    showLobby(gameCode, player) {
        this.menuScreen.style.display = 'none';
        this.lobbyScreen.style.display = 'block';
        this.lobbyGameCode.textContent = gameCode;
        this.updatePlayersList();
    }

    updatePlayersList() {
        if (!this.gameState) return;

        const players = this.gameState.players;
        this.playerCount.textContent = players.length;

        this.playersListContent.innerHTML = '';
        players.forEach(player => {
            const playerItem = document.createElement('div');
            playerItem.className = 'player-item';
            playerItem.innerHTML = `
                <div class="player-color" style="background-color: ${player.color}"></div>
                <span>${player.name} ${player.id === this.playerId ? '(You)' : ''}</span>
            `;
            this.playersListContent.appendChild(playerItem);
        });

        // Only show start button for the first player
        this.startGameBtn.style.display = players.length > 0 && players[0].id === this.playerId ? 'block' : 'none';
    }

    startGame() {
        this.socket.emit('startGame');
    }

    leaveGame() {
        this.socket.disconnect();
        this.socket = io();
        this.showMenu();
    }

    startGameplay() {
        this.lobbyScreen.style.display = 'none';
        this.gameScreen.style.display = 'block';
        this.playerScore.textContent = '0';
        this.gameStatus.textContent = 'Playing...';
    }

    handleKeyDown(e) {
        if (this.gameScreen.style.display !== 'block') return;

        const key = e.key.toLowerCase();
        this.keys[key] = true;

        // Prevent default for arrow keys
        if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
            e.preventDefault();
        }

        // Send movement to server
        let direction = null;
        switch (key) {
            case 'w':
            case 'arrowup':
                direction = 'up';
                break;
            case 's':
            case 'arrowdown':
                direction = 'down';
                break;
            case 'a':
            case 'arrowleft':
                direction = 'left';
                break;
            case 'd':
            case 'arrowright':
                direction = 'right';
                break;
        }

        if (direction) {
            this.socket.emit('move', direction);
        }
    }

    handleKeyUp(e) {
        const key = e.key.toLowerCase();
        this.keys[key] = false;
    }

    render() {
        if (!this.gameState || !this.ctx) return;

        const { players, grid } = this.gameState;
        const cellSize = 10;
        const gridSize = 50;

        // Clear canvas
        this.ctx.fillStyle = '#1a1a2e';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw grid
        this.ctx.strokeStyle = '#16213e';
        this.ctx.lineWidth = 0.5;
        for (let i = 0; i <= gridSize; i++) {
            this.ctx.beginPath();
            this.ctx.moveTo(i * cellSize, 0);
            this.ctx.lineTo(i * cellSize, gridSize * cellSize);
            this.ctx.stroke();

            this.ctx.beginPath();
            this.ctx.moveTo(0, i * cellSize);
            this.ctx.lineTo(gridSize * cellSize, i * cellSize);
            this.ctx.stroke();
        }

        // Draw captured areas
        for (let y = 0; y < gridSize; y++) {
            for (let x = 0; x < gridSize; x++) {
                if (grid[y][x] !== 0) {
                    const player = players.find(p => p.id === grid[y][x]);
                    if (player) {
                        this.ctx.fillStyle = player.color + '40'; // Add transparency
                        this.ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
                    }
                }
            }
        }

        // Draw players and trails
        players.forEach(player => {
            // Draw trail
            if (player.trail && player.trail.length > 0) {
                this.ctx.strokeStyle = player.color;
                this.ctx.lineWidth = 3;
                this.ctx.beginPath();
                this.ctx.moveTo(player.trail[0].x * cellSize + cellSize/2, player.trail[0].y * cellSize + cellSize/2);
                
                for (let i = 1; i < player.trail.length; i++) {
                    this.ctx.lineTo(player.trail[i].x * cellSize + cellSize/2, player.trail[i].y * cellSize + cellSize/2);
                }
                this.ctx.stroke();
            }

            // Draw player
            if (player.alive) {
                this.ctx.fillStyle = player.color;
                this.ctx.beginPath();
                this.ctx.arc(
                    player.x * cellSize + cellSize/2,
                    player.y * cellSize + cellSize/2,
                    cellSize/2 - 1,
                    0,
                    2 * Math.PI
                );
                this.ctx.fill();

                // Draw player border
                this.ctx.strokeStyle = '#fff';
                this.ctx.lineWidth = 2;
                this.ctx.stroke();
            }
        });

        // Update game status
        const alivePlayers = players.filter(p => p.alive);
        if (alivePlayers.length <= 1) {
            this.gameStatus.textContent = 'Game Over';
        }
    }

    showGameOver(winner) {
        this.gameScreen.style.display = 'none';
        this.gameOverScreen.style.display = 'block';

        if (winner) {
            this.gameResult.innerHTML = `
                <div class="winner">
                    🏆 Winner: ${winner.name} 🏆<br>
                    Score: ${winner.score}
                </div>
            `;
        } else {
            this.gameResult.innerHTML = '<div>No winner - everyone died!</div>';
        }

        // Show final scores
        this.finalScoresList.innerHTML = '';
        const sortedPlayers = [...this.gameState.players].sort((a, b) => b.score - a.score);
        
        sortedPlayers.forEach((player, index) => {
            const scoreItem = document.createElement('div');
            scoreItem.className = `score-item ${index === 0 ? 'winner' : ''}`;
            scoreItem.innerHTML = `
                <div style="display: flex; align-items: center;">
                    <div class="player-color" style="background-color: ${player.color}"></div>
                    <span>${player.name} ${player.id === this.playerId ? '(You)' : ''}</span>
                </div>
                <span>${player.score}</span>
            `;
            this.finalScoresList.appendChild(scoreItem);
        });
    }

    showNotification(message) {
        // Create a temporary notification
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: rgba(0, 0, 0, 0.8);
            color: white;
            padding: 15px 20px;
            border-radius: 10px;
            z-index: 1000;
            animation: slideIn 0.3s ease;
        `;
        notification.textContent = message;
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    showMenu() {
        this.gameOverScreen.style.display = 'none';
        this.lobbyScreen.style.display = 'none';
        this.gameScreen.style.display = 'none';
        this.menuScreen.style.display = 'block';
        this.joinInput.style.display = 'none';
        this.nameInput.style.display = 'none';
    }

    backToMenu() {
        this.socket.disconnect();
        this.socket = io();
        this.showMenu();
    }
}

// Initialize the game when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new LandIOGame();
});

// Add CSS animation for notifications
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
`;
document.head.appendChild(style);