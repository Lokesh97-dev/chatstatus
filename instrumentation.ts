export async function register() {
  // Start the uptime scheduler in the Node.js server process only —
  // not during `next build` and not in the edge runtime.
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    const { startScheduler } = await import("./lib/services/scheduler");
    startScheduler();
  }
}
