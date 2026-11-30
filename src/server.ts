import config from "./config";
import { connectDatabase } from "./database/db";
import { seedAdmin } from "./database/seedAdmin";
import { ensureQuranSeeded } from "./scripts/seedQuran";
import { server } from "./app";
import { initFirebase } from "./utils/firebase";
import { startKeepAlive } from "./utils/keepAlive";

const PORT = config.port;

connectDatabase()
  .then(async () => {
    initFirebase();
    await seedAdmin();
    await ensureQuranSeeded();
    startKeepAlive();
    server.listen(PORT, () => {
      console.log(
        `Server running at http://localhost:${PORT}${config.apiPrefix} (${config.env})`,
      );
    });
  })
  .catch((error: unknown) => {
    console.error("Database connection failed!!", error);
    process.exit(1);
  });
