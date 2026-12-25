# Test the 3D lobby on one computer

Bookmark [the local lobby](http://127.0.0.1:5176/en/community/lobby). The address stays the same across restarts. `127.0.0.1` means the computer running your browser. The [launcher](../../scripts/dev-lobby.mjs) sets port `5176` and checks the exact address, so keep `127.0.0.1` in the URL.

## Start a session

1. Open PowerShell in the client project and run

   ```powershell
   Set-Location C:\Codes\catspeak-client
   npm.cmd run dev:lobby
   ```

2. Leave that terminal running. When it prints **Open in both browsers**, open [the lobby](http://127.0.0.1:5176/en/community/lobby) in two separate windows on this computer. Chrome and Edge work well side by side. A regular window and a private window also work.
3. Look for **2 connected** in both footers. Each window gets a temporary player. Keep both players in the same scene to see each other.
4. Click into one window, move with WASD and click away from the clock to raise your hands. Check the other window for movement. Press Esc to release the mouse. Try switching windows, sitting with F near a seat and closing one window to check that the other shows **1 connected**.
5. Press Ctrl+C in the launcher terminal when finished. Next time, repeat step 1 and reopen the bookmark.

This session uses a mock API and local LiveKit data messages. It needs no CatSpeak login and does not test microphone, camera or production permissions. For two separate devices, use two accounts in the same call on a deployment built with `VITE_LOBBY_PREVIEW=true`. Choose 3D and enter the same scene.

## If something goes wrong

- **Page unavailable or wrong page** — Check the terminal. Only `dev:lobby` enables this test route. If the launcher is already running, reuse it.
- **Missing dependencies** — On a fresh checkout, run `npm.cmd ci` before starting. The launcher also needs a separate LiveKit server executable. It looks for `node_modules/.catspeak-livekit-1.14.1/livekit-server.exe` first, then `livekit-server` on PATH. A clean install can remove the copy under `node_modules`.
- **LiveKit unavailable** — Check the terminal for errors on TCP ports 5176 and 17880 or UDP port 17882. Stop any duplicate launcher, then reload both windows.
- **Connected but no avatar** — Check that both windows are in the same scene. If both players started in the same spot, walk a few steps apart.
