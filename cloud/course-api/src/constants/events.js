// Kafka-ով ուղարկվող իրադարձությունների (event) տեսակները.
// Producer-ը (course-api) և consumer-ը (notification-service) պետք է օգտագործեն նույն անունները.
const EVENT_TYPES = {
  ENROLLMENT_CREATED: "ENROLLMENT_CREATED",
  COURSE_COMPLETED: "COURSE_COMPLETED",
  ENROLLMENT_CANCELLED: "ENROLLMENT_CANCELLED",
};

module.exports = EVENT_TYPES;
