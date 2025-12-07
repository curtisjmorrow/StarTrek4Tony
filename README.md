# Starfleet Battles - Web Edition

A real-time multiplayer tactical space combat game inspired by the classic Star Trek tabletop game Starfleet Battles.

## Features

- **Real-time Multiplayer**: Multiple players can join and play simultaneously
- **Three Ship Classes**:
  - Constitution Class (balanced cruiser)
  - D7 Battle Cruiser (fast attacker)
  - Bird of Prey (high-speed striker)
- **Turn-based Combat**: Players take turns moving and firing weapons
- **Tactical Grid**: 20x15 hex-style grid for strategic positioning
- **Weapon Systems**: Phasers, Photon Torpedoes, Disruptors, and Plasma Weapons
- **Shield & Hull System**: Directional shields and hull integrity
- **Star Trek Themed UI**: Modern interface with cyan/black LCARS-inspired design

## Installation

1. Install Node.js (v14 or higher) if not already installed

2. Install dependencies:
```bash
npm install
```

## Running the Game

Start the server:
```bash
npm start
```

For development with auto-restart:
```bash
npm run dev
```

The game will be available at `http://localhost:3000`

## How to Play

### Joining the Game

1. Enter your commander name
2. Select your ship class
3. Click "ENGAGE" to join the battle
4. Click "Ready for Battle" when you're prepared to start

### Gameplay

**Your Turn:**
- Click on the grid to move your ship (consumes movement points)
- Click on enemy ships to target them
- Use weapon buttons to fire at the selected target
- Click "End Turn" when finished

**Combat:**
- **Phasers**: Short-range energy weapons
- **Photon Torpedoes**: Long-range missiles (limited ammunition)
- **Disruptors**: Klingon/Romulan energy weapons
- **Plasma Weapons**: Romulan specialty weapon

**Victory:**
Destroy enemy ships by depleting their shields and hull!

### Ship Stats

**Constitution Class Cruiser**
- Hull: 20
- Shields: F:10, A:8, P:8, S:8
- Speed: 8
- Weapons: Phasers (range 5, dmg 3), Photon Torpedoes (range 8, dmg 6, qty 4)

**D7 Battle Cruiser**
- Hull: 18
- Shields: F:9, A:7, P:7, S:7
- Speed: 9
- Weapons: Disruptors (range 4, dmg 3), Photon Torpedoes (range 8, dmg 5, qty 3)

**Bird of Prey**
- Hull: 15
- Shields: F:8, A:6, P:6, S:6
- Speed: 10
- Weapons: Plasma Weapon (range 6, dmg 8, qty 2), Disruptors (range 4, dmg 2)

## Technical Details

**Backend:**
- Node.js + Express
- Socket.io for real-time communication
- In-memory game state management

**Frontend:**
- Vanilla JavaScript
- HTML5 Canvas for game rendering
- CSS3 animations and effects

## Future Enhancements

- Hex grid instead of square grid
- More ship classes and factions
- Advanced damage system (system damage, criticals)
- Power allocation mechanics
- Movement phases (impulse movement)
- Special abilities (cloaking, transporters)
- Game rooms and matchmaking
- Persistent game state (database)
- Sound effects and music

## License

MIT License - Feel free to modify and distribute!

## Credits

Based on the Starfleet Battles tabletop game by Amarillo Design Bureau.
This is an unofficial fan project and is not affiliated with or endorsed by Paramount Pictures or Amarillo Design Bureau.
