import { env } from "./config/env";
import { createApp } from "./app";
import {
  startMasterExcelWatcher,
  stopMasterExcelWatcher,
} from "./lib/excelWatcher";

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`RV Brewing SFA API listening on port ${env.PORT}`);
  startMasterExcelWatcher();
});

function shutdown(signal: string): void {
  console.log(`Received ${signal}; shutting down...`);
  stopMasterExcelWatcher();
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
