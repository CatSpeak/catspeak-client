/* global process */
import { defineConfig, loadEnv } from "vite"
import react from "@vitejs/plugin-react"
import path from "path"
import { fileURLToPath } from "url"
import livekitDevToken from "./plugins/livekitDevToken.js"
import { handleMockRequest } from "./scripts/mock-server.mjs"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Load env vars into process.env (for server-side plugins).
  // Do NOT create .env.development.local for dev mode switches; use `npm run dev:mock` (`--mode mock`) instead.
  const env = loadEnv(mode, process.cwd(), "")
  Object.assign(process.env, env)

  const useMockApi = mode === "mock" || env.VITE_MOCK_API === "true"
  const mockPort = Number(env.MOCK_API_PORT || 4000)
  const mockTarget = `http://127.0.0.1:${mockPort}`

  const mockApiPlugin = {
    name: "catspeak-mock-api",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url || ""
        if (url.startsWith("/api") || url.startsWith("/hubs")) {
          // Rewrite /api/social -> /api to match Vite's production/staging proxy rewrite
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
    plugins: [react(), ...(useMockApi ? [mockApiPlugin] : [])],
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
      keepNames: true,
    },
    worker: {
      format: "es",
    },
    define: {
      global: "globalThis",
    },
    server: {
      proxy: {
        "/api/v1/Instructors": {
          target: useMockApi ? mockTarget : "https://instructor-staging-api.catspeak.com.vn",
          changeOrigin: true,
          secure: !useMockApi,
        },
        "/api/v1/instructor": {
          target: useMockApi ? mockTarget : "https://instructor-staging-api.catspeak.com.vn",
          changeOrigin: true,
          secure: !useMockApi,
        },
        "/api/teacher": {
          target: useMockApi ? mockTarget : "https://instructor-staging-api.catspeak.com.vn",
          changeOrigin: true,
          secure: !useMockApi,
        },
        "/api/student": {
          target: useMockApi ? mockTarget : "https://instructor-staging-api.catspeak.com.vn",
          changeOrigin: true,
          secure: !useMockApi,
        },
        "/api/explore": {
          target: useMockApi ? mockTarget : "https://instructor-staging-api.catspeak.com.vn",
          changeOrigin: true,
          secure: !useMockApi,
        },
        "/api/personal-materials": {
          target: useMockApi ? mockTarget : "https://instructor-staging-api.catspeak.com.vn",
          changeOrigin: true,
          secure: !useMockApi,
        },
        "/api/vouchers": {
          target: useMockApi ? mockTarget : "https://instructor-staging-api.catspeak.com.vn",
          changeOrigin: true,
          secure: !useMockApi,
        },
        "/api/v1/Payments": {
          target: useMockApi ? mockTarget : "https://staging-api.catspeak.com.vn",
          changeOrigin: true,
          secure: !useMockApi,
        },
        "/api/social": {
          target: useMockApi ? mockTarget : "https://social-staging-api.catspeak.com.vn",
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/api\/social/, "/api"),
        },
        "/api": {
          target: useMockApi ? mockTarget : "https://staging-api.catspeak.com.vn",
          changeOrigin: true,
          secure: false,
        },
        "/hubs/social": {
          target: useMockApi ? mockTarget : "https://social-staging-api.catspeak.com.vn",
          changeOrigin: true,
          secure: false,
          ws: true,
        },
        "/hubs": {
          target: useMockApi ? mockTarget : "https://staging-api.catspeak.com.vn",
          changeOrigin: true,
          // secure: true,
          secure: false,
          ws: true,
        },

        "/r2": {
          target:
            "https://3bef3ed6d4d479f38c51000461eeaa0f.r2.cloudflarestorage.com",
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/r2/, ""),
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
    // esbuild: {
    //   drop: mode === "production" ? ["console", "debugger"] : [],
    // },
  }
})
