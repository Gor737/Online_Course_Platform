const app = require("./app");
require("./models");
const { PORT } = require("./config/env");
const { ensureDatabaseExists, sequelize } = require("./config/database");
const { connectProducer, disconnectProducer } = require("./kafka/producer");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Kubernetes-ում PostgreSQL-ը կարող է դեռ չսկսած լինել, ուստի մի քանի անգամ փորձում ենք.
const connectDatabase = async (retries = 15, delayMs = 4000) => {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await ensureDatabaseExists();
      await sequelize.authenticate();
      return;
    } catch (err) {
      console.log(`Database not ready (attempt ${attempt}/${retries}): ${err.message}`);
      await sleep(delayMs);
    }
  }
  throw new Error("Could not connect to the database");
};

const start = async () => {
  try {
    await connectDatabase();
    await sequelize.sync({ alter: true });
    await connectProducer();

    const server = app.listen(PORT, () => {
      console.log(`Server is running on port: ${PORT}`);
    });

    // Kubernetes-ը pod-ը կանգնեցնելիս ուղարկում է SIGTERM. փակում ենք կապերը կոկիկ.
    const shutdown = async () => {
      console.log("Shutting down...");
      server.close();
      await disconnectProducer();
      await sequelize.close();
      process.exit(0);
    };
    process.on("SIGTERM", shutdown);
    process.on("SIGINT", shutdown);
  } catch (err) {
    console.log(err.message);
    process.exit(1);
  }
};

start();
