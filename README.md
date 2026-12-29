# Snowbound Valley — Local & Mobile Run Guide

## Option 1: Instant Run (Pre-Built `dist/` Folder)
Because modern browsers block ES modules over `file://`, start a tiny local server inside the `dist/` folder:

### Windows (Easy Double-Click)
Double-click **`start-windows.bat`** — it starts a local server and opens your browser automatically!

### Mac / Linux
Open Terminal in this folder and run:
```bash
chmod +x start-mac-linux.sh && ./start-mac-linux.sh
```

### Or Manual (Python / Node)
```bash
cd dist
python3 -m http.server 8080
```
Then open **http://localhost:8080** on your computer.

---

## Play on Mobile Phone (Same Wi-Fi)
1. Start the server (using `start-windows.bat` or `python3 -m http.server 8080 --bind 0.0.0.0`).
2. Find your PC's local IP address (`ipconfig` on Windows, `ifconfig` / `ip a` on Mac/Linux).
3. On your phone browser, open **`http://<YOUR-PC-IP>:8080`**.
4. The **Mobile Touch Pad** (virtual joystick + DRIFT / BOOST / Q-E blade / Horn / Reset) activates automatically on touch screens! You can also toggle it anytime using the **Gamepad** icon in the top-right HUD.

---

## Option 2: Run Source Code (Development Mode)
Requires Node.js 18+:
```bash
npm install
npm run dev -- --host
```
Then open the printed URL on your computer or phone.

---

## Controls
- **PC**: `WASD` / Arrows drive · `Space` drift · `Shift` boost · `Q/E` blade angle · `H` horn · `R` reset · `M` mute · `Esc` pause
- **Mobile**: Left virtual joystick (drive/steer) · Right buttons (`DRIFT`, `BOOST`, `◀ Q / E ▶` blade, Horn, Reset)
