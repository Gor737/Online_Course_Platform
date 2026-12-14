const { Kafka, logLevel } = require("kafkajs");
const { KAFKA } = require("../config/env");

// Kafka client. brokers = Kafka սերվերների հասցեները (Kubernetes-ում՝ "kafka:9092")
const kafka = new Kafka({
  clientId: KAFKA.CLIENT_ID,
  brokers: KAFKA.BROKERS,
  logLevel: logLevel.WARN,
});

const producer = kafka.producer();
let connected = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Topic-ը ստեղծում ենք 3 partition-ով, որ consumer-ի մի քանի replica-ներ
// կարողանան աշխատանքը բաժանել իրար միջև.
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

// Kubernetes-ում Kafka-ն կարող է դեռ պատրաստ չլինել, երբ course-api-ն սկսում է,
// ուստի փորձում ենք մի քանի անգամ (retry).
const connectProducer = async (retries = 15, delayMs = 4000) => {
  if (!KAFKA.ENABLED) {
    console.log("Kafka is disabled (KAFKA_ENABLED=false), events will not be published.");
    return;
  }

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await ensureTopic();
      await producer.connect();
      connected = true;
      console.log(`Kafka producer connected to ${KAFKA.BROKERS.join(",")}`);
      return;
    } catch (err) {
      console.log(`Kafka not ready (attempt ${attempt}/${retries}): ${err.message}`);
      await sleep(delayMs);
    }
  }
  throw new Error("Could not connect to Kafka");
};

/**
 * Հաղորդագրություն է գրում Kafka-ի topic-ում.
 * key = enrollmentId → նույն enrollment-ի բոլոր event-ները ընկնում են նույն partition,
 * ուստի consumer-ը դրանք ստանում է ճիշտ հերթականությամբ.
 */
const publishEvent = async (type, payload) => {
  if (!connected) return;

  const event = {
    type,
    occurredAt: new Date().toISOString(),
    payload,
  };

  try {
    await producer.send({
      topic: KAFKA.TOPIC,
      messages: [{ key: String(payload.enrollmentId), value: JSON.stringify(event) }],
    });
    console.log(`Published ${type} (enrollmentId=${payload.enrollmentId})`);
  } catch (err) {
    // Kafka-ի խնդիրը չպետք է «կոտրի» օգտատիրոջ հարցումը. գրանցումն արդեն պահված է DB-ում.
    console.error(`Failed to publish ${type}: ${err.message}`);
  }
};

const disconnectProducer = async () => {
  if (connected) await producer.disconnect();
};

module.exports = { connectProducer, publishEvent, disconnectProducer };
