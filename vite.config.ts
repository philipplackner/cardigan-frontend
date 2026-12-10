import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

const DEFAULT_API_PROXY_TARGET = 'http://localhost:8080'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Read without a VITE_ prefix, so the target never ends up in the client bundle.
  const target =
    loadEnv(mode, process.cwd(), '').API_PROXY_TARGET ||
    DEFAULT_API_PROXY_TARGET
  const apiProxy = { '/api': { target, changeOrigin: true } }
  return {
    plugins: [
      // Must run before the React plugin so it can split route files first.
      tanstackRouter({
        target: 'react',
        routesDirectory: './src/app/routes',
        generatedRouteTree: './src/app/routeTree.gen.ts',
        autoCodeSplitting: true,
      }),
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      tailwindcss(),
    ],
    resolve: { tsconfigPaths: true },
    server: { proxy: apiProxy },
    preview: { proxy: apiProxy },
  }
})
