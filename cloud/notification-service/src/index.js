const os = require("os");
const { Kafka, logLevel } = require("kafkajs");
const { KAFKA } = require("./config");
const { pool, initTables } = require("./db");
const { handleEvent } = require("./handlers");

// os.hostname() Kubernetes-ում pod-ի անունն է. logs-ում երևում է, թե որ replica-ն մշակեց հաղորդագրությունը
const POD = os.hostname();

const kafka = new Kafka({
  clientId: KAFKA.CLIENT_ID,
  brokers: KAFKA.BROKERS,
  logLevel: logLevel.WARN,
});

const consumer = kafka.consumer({ groupId: KAFKA.GROUP_ID });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// PostgreSQL-ը և Kafka-ն կարող են դեռ պատրաստ չլինել → մի քանի փորձ (retry)
const withRetry = async (name, fn, retries = 20, delayMs = 4000) => {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      console.log(`${name} not ready (attempt ${attempt}/${retries}): ${err.message}`);
      await sleep(delayMs);
    }
  }
  throw new Error(`Could not connect to ${name}`);
};

const ensureTopic = async () => {
  const admin = kafka.admin();
  await admin.connect();
  try {
    await admin.createTopics({
      topics: [{ topic: KAFKA.TOPIC, numPartitions: 3, replicationFactor: 1 }],
    });
  } finally {
    await admin.disconnect();
  }
};

const start = async () => {
  await withRetry("PostgreSQL", initTables);
  await withRetry("Kafka", async () => {
    await ensureTopic();
    await consumer.connect();
  });

  // fromBeginning: true → եթե group-ը նոր է, կարդում է topic-ի ամենասկզբից
  await consumer.subscribe({ topic: KAFKA.TOPIC, fromBeginning: true });
  console.log(`[${POD}] Listening on topic "${KAFKA.TOPIC}" (group "${KAFKA.GROUP_ID}")`);

  await consumer.run({
    // eachMessage-ը կանչվում է ամեն հաղորդագրության համար.
    // Եթե ֆունկցիան սխալ նետի, offset-ը չի commit-վի, և Kafka-ն նորից կուղարկի այն.
    eachMessage: async ({ partition, message }) => {
      let event;
      try {
        event = JSON.parse(message.value.toString());
      } catch {
        // Սխալ ձևաչափի հաղորդագրությունը բաց ենք թողնում, այլապես այն անվերջ կկրկնվեր
        console.log(`[${POD}] invalid JSON at offset ${message.offset}, skipped`);
        return;
      }
      console.log(`[${POD}] partition=${partition} offset=${message.offset} type=${event.type}`);
      await handleEvent(event);
    },
  });
};

const shutdown = async () => {
  console.log("Shutting down...");
  try {
    await consumer.disconnect();
    await pool.end();
  } finally {
    process.exit(0);
  }
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

start().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
