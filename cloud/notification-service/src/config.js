require("dotenv").config({ quiet: true });

module.exports = {
  DB: {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || "online_course",
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  },
  KAFKA: {
    BROKERS: (process.env.KAFKA_BROKERS || "localhost:9092").split(","),
    CLIENT_ID: process.env.KAFKA_CLIENT_ID || "notification-service",
    TOPIC: process.env.KAFKA_TOPIC || "enrollment-events",
    // Նույն groupId ունեցող consumer-ները բաժանում են partition-ները իրար միջև
    GROUP_ID: process.env.KAFKA_GROUP_ID || "notification-service",
  },
};
