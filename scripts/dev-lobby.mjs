// Isolated loopback room for testing without CatSpeak credentials or media.
import { randomBytes, randomUUID } from "node:crypto"
import { existsSync } from "node:fs"
import { spawn } from "node:child_process"
import { createServer } from "vite"
import { AccessToken } from "livekit-server-sdk"

const binary = "node_modules/.catspeak-livekit-1.14.1/livekit-server.exe"
const secret = randomBytes(32).toString("hex")
const host = "127.0.0.1"
const port = 5176
const origin = `http://${host}:${port}`
let count = 0

const vite = await createServer({
  mode: "mock",
  server: { host, port, strictPort: true, cors: false },
  define: { "import.meta.env.VITE_LOCAL_LOBBY": "true" },
  plugins: [{
    name: "local-lobby-test",
    configureServer(server) {
      server.middlewares.use("/__lobby_test", async (req, res, next) => {
        if (req.method !== "POST" || req.headers.origin !== origin ||
          req.headers.host !== new URL(origin).host || req.socket.remoteAddress !== host) {
          res.writeHead(403).end()
          return
        }
        try {
          const number = ++count
          const token = new AccessToken("localtest", secret, {
            identity: randomUUID(), name: "Player " + number, ttl: "5m",
          })
          token.addGrant({ room: "local-lobby", roomJoin: true, canPublish: false,
            canSubscribe: true, canPublishData: true })
          res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" })
          res.end(JSON.stringify({ token: await token.toJwt(), x: number % 2 ? -.85 : .85 }))
        } catch (error) { next(error) }
      })
    },
  }],
})
// The ICE/TCP listener ignores --bind. Only use loopback UDP for this demo.
const config = `port: 17880
rtc:
  tcp_port: 0
  udp_port: 17882
  enable_loopback_candidate: true
  ips:
    includes: [127.0.0.1/32]`
const livekit = spawn(existsSync(binary) ? binary : "livekit-server",
  ["--bind", host, "--node-ip", host, "--config-body", config], {
    windowsHide: true, stdio: "inherit",
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, LIVEKIT_KEYS: "localtest: " + secret },
  })
livekit.on("error", () => {
  console.error("Install livekit-server on PATH to run the local lobby.")
  process.exit(1)
})
livekit.on("exit", code => process.exit(code ?? 1))
process.on("exit", () => livekit.kill())
process.on("SIGINT", () => process.exit(0))
process.on("SIGTERM", () => process.exit(0))
await vite.listen()
console.log("Open in both browsers: " + origin + "/en/community/lobby")
