require("dotenv").config({ quiet: true });

const env = {
  PORT: process.env.PORT,
  DB: {
    NAME: process.env.DB_NAME,
    USER: process.env.DB_USER,
    PASSWORD: process.env.DB_PASSWORD,
    HOST: process.env.DB_HOST,
    PORT: process.env.DB_PORT,
    DIALECT: process.env.DB_DIALECT,
    DEFAULT_NAME: process.env.DB_DEFAULT_NAME,
  },
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,

  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET,
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN,

  // Kafka (Lab 5) — course-api-ն այստեղ PRODUCER է
  KAFKA: {
    ENABLED: process.env.KAFKA_ENABLED !== "false",
    BROKERS: (process.env.KAFKA_BROKERS || "localhost:9092").split(","),
    CLIENT_ID: process.env.KAFKA_CLIENT_ID || "course-api",
    TOPIC: process.env.KAFKA_TOPIC || "enrollment-events",
  },
};

module.exports = env;
