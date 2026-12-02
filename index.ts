import "dotenv/config";
import app from "./app.js";
import logger from "./src/logger.js";

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  logger.info(
    `Server is running on port ${PORT}: http://localhost:${PORT}/api-docs`,
  );
});
