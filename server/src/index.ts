import { createSignalingServer } from "./app.ts";

const port = Number(process.env.PORT ?? 4001);
const origins = (process.env.CLIENT_ORIGIN ?? "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const ttlMs = Number(process.env.ROOM_TTL_MS ?? 60 * 60 * 1000);

const { httpServer } = createSignalingServer({
  clientOrigins: origins,
  ttlMs,
});

httpServer.listen(port, () => {
  console.log(`[snapbooth-signal] listening on :${port}`);
  console.log(`[snapbooth-signal] allowed origins: ${origins.join(", ")}`);
  console.log(
    `[snapbooth-signal] empty rooms expire after ${Math.round(
      ttlMs / 60_000,
    )} min`,
  );
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    httpServer.close(() => process.exit(0));
  });
}
