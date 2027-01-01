/* global process */
import { defineConfig, loadEnv } from "vite"
import react from "@vitejs/plugin-react"
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"
import { handleMockRequest } from "./scripts/mock-server.mjs"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const MIME_BY_EXT = {
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".wasm": "application/wasm",
  ".tflite": "application/octet-stream",
  ".data": "application/octet-stream",
  ".binarypb": "application/octet-stream",
}

function selfHostTinyMcePlugin() {
  const tinySrcDir = path.resolve(__dirname, "node_modules/tinymce")
  const tinyDistDir = path.resolve(__dirname, "dist/tinymce")

  const serveMiddleware = (req, res, next) => {
    const reqUrl = (req.url || "").split("?")[0]
    if (!reqUrl.startsWith("/tinymce/")) return next()
    const relPath = reqUrl.slice("/tinymce/".length)
    const filePath = path.resolve(tinySrcDir, relPath)
    if (!filePath.startsWith(tinySrcDir + path.sep) || !fs.existsSync(filePath)) {
      return next()
    }
    const stat = fs.statSync(filePath)
    if (!stat.isFile()) return next()
    const ext = path.extname(filePath).toLowerCase()
    res.setHeader("Content-Type", MIME_BY_EXT[ext] || "application/octet-stream")
    fs.createReadStream(filePath).pipe(res)
  }

  return {
    name: "self-host-tinymce",
    configureServer(server) {
      server.middlewares.use(serveMiddleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveMiddleware)
    },
    closeBundle() {
      if (fs.existsSync(tinySrcDir)) {
        fs.mkdirSync(tinyDistDir, { recursive: true })
        fs.cpSync(tinySrcDir, tinyDistDir, { recursive: true })
      }
    },
  }
}

function selfHostMediaPipePlugin() {
  const entries = [
    {
      urlPrefix: "/mediapipe/tasks-vision/wasm/",
      srcDir: path.resolve(__dirname, "node_modules/@mediapipe/tasks-vision/wasm"),
      distDir: path.resolve(__dirname, "dist/mediapipe/tasks-vision/wasm"),
    },
    {
      urlPrefix: "/mediapipe/face_mesh/",
      srcDir: path.resolve(__dirname, "node_modules/@mediapipe/face_mesh"),
      distDir: path.resolve(__dirname, "dist/mediapipe/face_mesh"),
    },
  ]

  const IMMUTABLE_EXTS = new Set([".wasm", ".data", ".binarypb", ".js"])

  const serveMiddleware = (req, res, next) => {
    const reqUrl = (req.url || "").split("?")[0]
    const entry = entries.find((e) => reqUrl.startsWith(e.urlPrefix))
    if (!entry) return next()
    let relPath
    try {
      relPath = decodeURIComponent(reqUrl.slice(entry.urlPrefix.length))
    } catch {
      return next()
    }
    if (!relPath || relPath.includes("\0") || relPath.includes("\\")) return next()
    const filePath = path.resolve(entry.srcDir, relPath)
    if (!filePath.startsWith(entry.srcDir + path.sep) || !fs.existsSync(filePath)) {
      return next()
    }
    const stat = fs.statSync(filePath)
    if (!stat.isFile()) return next()
    const ext = path.extname(filePath).toLowerCase()
    res.setHeader("Content-Type", MIME_BY_EXT[ext] || "application/octet-stream")
    if (IMMUTABLE_EXTS.has(ext)) {
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable")
    }
    fs.createReadStream(filePath).pipe(res)
  }

  return {
    name: "self-host-mediapipe",
    configureServer(server) {
      server.middlewares.use(serveMiddleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveMiddleware)
    },
    closeBundle() {
      for (const entry of entries) {
        if (fs.existsSync(entry.srcDir)) {
          fs.mkdirSync(entry.distDir, { recursive: true })
          fs.cpSync(entry.srcDir, entry.distDir, { recursive: true })
        }
      }
    },
  }
}

function appVersionPlugin(buildId) {
  return {
    name: "catspeak-app-version",
    closeBundle() {
      const distDir = path.resolve(__dirname, "dist")
      fs.mkdirSync(distDir, { recursive: true })
      fs.writeFileSync(
        path.join(distDir, "version.json"),
        JSON.stringify({ build: buildId }),
        "utf-8",
      )
    },
  }
}

const toOrigin = (rawUrl, fallback) => {
  try {
    return rawUrl && /^https?:\/\//i.test(rawUrl) ? new URL(rawUrl).origin : fallback
  } catch {
    return fallback
  }
}

const R2_TARGET =
  "https://3bef3ed6d4d479f38c51000461eeaa0f.r2.cloudflarestorage.com"

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Load env vars into process.env (for server-side plugins).
  // Do NOT create .env.development.local for dev mode switches; use `npm run dev:mock` (`--mode mock`) instead.
  const env = loadEnv(mode, process.cwd(), "")
  Object.assign(process.env, env)

  // `VITE_*_BASE_URL` may point at `/api` locally or an absolute API URL in
  // other environments; proxy rules always need the bare origin.
  const instructorOrigin = toOrigin(
    env.VITE_INSTRUCTOR_API_BASE_URL,
    "https://instructor-staging-api.catspeak.com.vn",
  )
  const socialOrigin = toOrigin(
    env.VITE_SOCIAL_API_BASE_URL,
    "https://social-staging-api.catspeak.com.vn",
  )
  const coreOrigin = toOrigin(
    env.VITE_API_BASE_URL,
    "https://staging-api.catspeak.com.vn",
  )
  const instructorSecure = instructorOrigin.startsWith("https://")
  const socialSecure = socialOrigin.startsWith("https://")
  const coreSecure = coreOrigin.startsWith("https://")

  // Dev-only LiveKit WebSocket proxy for `cloudflared` HTTPS/`wss://` local
  // mobile testing. `server.proxy` never applies to preview or production builds.
  const localLiveKitProxyTarget =
    env.VITE_LOCAL_LIVEKIT_PROXY_TARGET || "http://localhost:7880"

  // `npm run dev:mock` (or VITE_MOCK_API=true): answer /api and /hubs from the
  // local mock server before they reach the proxy rules below.
  const useMockApi = mode === "mock" || env.VITE_MOCK_API === "true"
  const appBuildId =
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.VITE_APP_BUILD ||
    String(Date.now())
  const mockApiPlugin = {
    name: "catspeak-mock-api",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url || ""
        if (url.startsWith("/api") || url.startsWith("/hubs")) {
          // Rewrite /api/social -> /api to match the social proxy rewrite
          if (url.startsWith("/api/social")) {
            req.url = url.replace(/^\/api\/social/, "/api")
          }
          Promise.resolve(handleMockRequest(req, res)).catch(next)
          return
        }
        next()
      })
    },
  }

  return {
    plugins: [
      react(),
      selfHostTinyMcePlugin(),
      selfHostMediaPipePlugin(),
      ...(mode === "production" ? [appVersionPlugin(appBuildId)] : []),
      ...(useMockApi ? [mockApiPlugin] : []),
    ],
    optimizeDeps: {
      // mediapipe wasm uses Emscripten Module['arguments'] which esbuild
      // incorrectly minifies to plain `arguments_` causing
      // "Module.arguments has been replaced with plain arguments_" abort.
      // Exclude from pre-bundle to keep original wasm loader intact.
      exclude: ["@mediapipe/tasks-vision", "@mediapipe/face_mesh"],
      esbuildOptions: {
        keepNames: true,
      },
    },
    esbuild: {
      drop: mode === "production" ? ["console", "debugger"] : [],
    },
    worker: {
      format: "es",
    },
    define: {
      global: "globalThis",
      __APP_BUILD__: JSON.stringify(mode === "production" ? appBuildId : ""),
    },
    server: {
      proxy: {
        "/api/v1/Instructors": {
          target: instructorOrigin,
          changeOrigin: true,
          secure: instructorSecure,
        },
        "/api/v1/instructor": {
          target: instructorOrigin,
          changeOrigin: true,
          secure: instructorSecure,
        },
        "/api/media": {
          target: instructorOrigin,
          changeOrigin: true,
          secure: instructorSecure,
        },
        "/api/teacher": {
          target: instructorOrigin,
          changeOrigin: true,
          secure: instructorSecure,
        },
        "/api/student": {
          target: instructorOrigin,
          changeOrigin: true,
          secure: instructorSecure,
        },
        "/api/explore": {
          target: instructorOrigin,
          changeOrigin: true,
          secure: instructorSecure,
        },
        "/api/personal-materials": {
          target: instructorOrigin,
          changeOrigin: true,
          secure: instructorSecure,
        },
        // Student/vault voucher routes belong to the core API, so they must be
        // matched before the broad instructor `/api/vouchers` rule below.
        "/api/vouchers/templates": {
          target: coreOrigin,
          changeOrigin: true,
          secure: coreSecure,
        },
        "/api/vouchers/inventory": {
          target: coreOrigin,
          changeOrigin: true,
          secure: coreSecure,
        },
        "/api/vouchers/redeem": {
          target: coreOrigin,
          changeOrigin: true,
          secure: coreSecure,
        },
        "/api/vouchers": {
          target: instructorOrigin,
          changeOrigin: true,
          secure: instructorSecure,
        },
        "/api/v1/Payments": {
          target: coreOrigin,
          changeOrigin: true,
          secure: coreSecure,
        },
        "/api/commission-tiers": {
          target: instructorOrigin,
          changeOrigin: true,
          secure: instructorSecure,
        },
        "/api/social": {
          target: socialOrigin,
          changeOrigin: true,
          secure: socialSecure,
          rewrite: (path) => path.replace(/^\/api\/social/, "/api"),
        },
        "/api": {
          target: coreOrigin,
          changeOrigin: true,
          secure: coreSecure,
        },
        "/hubs/social": {
          target: socialOrigin,
          changeOrigin: true,
          secure: socialSecure,
          ws: true,
        },
        "/hubs": {
          target: coreOrigin,
          changeOrigin: true,
          secure: coreSecure,
          ws: true,
        },

        "/r2": {
          target: R2_TARGET,
          changeOrigin: true,
          secure: R2_TARGET.startsWith("https://"),
          rewrite: (path) => path.replace(/^\/r2/, ""),
        },
        // Dev-only LiveKit WebSocket proxy (see localLiveKitProxyTarget above).
        "/lk": {
          target: localLiveKitProxyTarget,
          changeOrigin: true,
          ws: true,
          secure: localLiveKitProxyTarget.startsWith("https://"),
          rewrite: (path) => path.replace(/^\/lk/, ""),
        },
      },
    },
    build: {
      outDir: "dist",
      rollupOptions: {
        output: {
          manualChunks: {
            "react-vendor": ["react", "react-dom", "react-router-dom"],
            "redux-vendor": ["@reduxjs/toolkit", "react-redux"],
            "mediapipe-face": ["@mediapipe/face_mesh"],
            "mediapipe-tasks": ["@mediapipe/tasks-vision"],
          },
        },
        onwarn(warning, warn) {
          // @mediapipe/face_mesh is dynamically imported and large; suppress the
          // "Can't resolve dynamic import" advisory (it resolves at runtime).
          if (
            warning.code === "UNRESOLVED_IMPORT" &&
            warning.exporter?.includes("face_mesh")
          )
            return
          warn(warning)
        },
      },
      chunkSizeWarningLimit: 1000,
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
        "react-hot-toast": path.resolve(
          __dirname,
          "./src/shared/utils/toastBridge.jsx",
        ),
        "@layouts": path.resolve(__dirname, "./src/layouts"),

        "@routes": path.resolve(__dirname, "./src/routes"),
        "@utils": path.resolve(__dirname, "./src/shared/utils"),
        "@hooks": path.resolve(__dirname, "./src/shared/hooks"),
        "@store": path.resolve(__dirname, "./src/store"),
        "@services": path.resolve(__dirname, "./src/shared/services"),
        "@styles": path.resolve(__dirname, "./src/shared/styles"),
        "@config": path.resolve(__dirname, "./src/shared/config"),
        "@i18n": path.resolve(__dirname, "./src/shared/i18n"),
        "@context": path.resolve(__dirname, "./src/shared/context"),
      },
    },
  }
})
