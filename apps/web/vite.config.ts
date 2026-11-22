import { readFileSync } from "node:fs";
import { TLSSocket } from "node:tls";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { defineConfig, loadEnv, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import basicSsl from "@vitejs/plugin-basic-ssl";
import tailwindcss from "@tailwindcss/vite";

const envDir = fileURLToPath(new URL("../../", import.meta.url));
export default defineConfig(({ mode }) => {
  const { PORT, TLS_CERT_FILE, TLS_KEY_FILE, TLS_KEY_PASSPHRASE } = loadEnv(
    mode,
    envDir,
    "",
  );
  if (Boolean(TLS_CERT_FILE) !== Boolean(TLS_KEY_FILE)) {
    throw new Error("Configure both TLS_CERT_FILE and TLS_KEY_FILE.");
  }
  const https =
    TLS_CERT_FILE && TLS_KEY_FILE
      ? {
          cert: readFileSync(resolve(envDir, TLS_CERT_FILE)),
          key: readFileSync(resolve(envDir, TLS_KEY_FILE)),
          passphrase: TLS_KEY_PASSPHRASE,
        }
      : undefined;
  const proxy: Record<string, ProxyOptions> = {
    "/api": {
      target: `http://127.0.0.1:${PORT || 3001}`,
      configure(proxyServer) {
        proxyServer.on("proxyReq", (outgoing, incoming) => {
          const tls =
            incoming.socket instanceof TLSSocket && incoming.socket.encrypted;
          outgoing.setHeader("X-Forwarded-Proto", tls ? "https" : "http");
          if (incoming.socket.remoteAddress) {
            outgoing.setHeader(
              "X-Forwarded-For",
              incoming.socket.remoteAddress,
            );
          }
        });
      },
    },
  };
  return {
    envDir,
    plugins: [
      react(),
      tailwindcss(),
      !https &&
        basicSsl({
          domains: ["localhost"],
          certDir: resolve(envDir, ".certs/vite"),
        }),
    ],
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
      dedupe: ["react", "react-dom"],
    },
    server: { proxy, https, port: 5173, strictPort: true },
    preview: { proxy, https, port: 4173, strictPort: true },
  };
});
