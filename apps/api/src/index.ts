import "dotenv/config";
import { createApp } from "./app.js";
import { prisma } from "./lib/prisma.js";
import { startWorker } from "./worker.js";

const port = Number(process.env.PORT || 3001);
const app = createApp(prisma);

startWorker(prisma);

app.listen(port, () => {
  console.log(`Smart Expense Tracker API running on http://localhost:${port}`);
});
