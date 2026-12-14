const crypto = require("crypto");
const { pool } = require("./db");

// Kafka-ն երաշխավորում է "at-least-once" առաքում. նույն հաղորդագրությունը կարող է
// գալ 2 անգամ (օր.՝ pod-ի վերագործարկումից հետո). Դրա համար ամեն INSERT ունի
// ON CONFLICT DO NOTHING. կրկնված event-ը կրկնակի ծանուցում/սերտիֆիկատ չի ստեղծի
// (սա կոչվում է idempotency).

const saveNotification = async (type, payload, message) => {
  const result = await pool.query(
    `INSERT INTO notifications (event_type, enrollment_id, user_id, email, message)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (event_type, enrollment_id) DO NOTHING`,
    [type, payload.enrollmentId, payload.userId, payload.studentEmail || null, message],
  );
  return result.rowCount === 1;
};

const onEnrollmentCreated = async (payload) => {
  const message = `Hi ${payload.studentName}, welcome to "${payload.courseTitle}"! Good luck with your studies.`;
  const isNew = await saveNotification("ENROLLMENT_CREATED", payload, message);
  if (isNew) console.log(`[EMAIL] to ${payload.studentEmail}: ${message}`);
  else console.log(`Duplicate ENROLLMENT_CREATED for enrollment ${payload.enrollmentId}, skipped`);
};

const onCourseCompleted = async (payload) => {
  const code = `CERT-${payload.courseId}-${payload.userId}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

  const result = await pool.query(
    `INSERT INTO certificates (enrollment_id, user_id, course_id, student_name, course_title, certificate_code)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (enrollment_id) DO NOTHING`,
    [payload.enrollmentId, payload.userId, payload.courseId, payload.studentName, payload.courseTitle, code],
  );

  if (result.rowCount === 0) {
    console.log(`Certificate for enrollment ${payload.enrollmentId} already exists, skipped`);
    return;
  }

  const message = `Congratulations ${payload.studentName}! You completed "${payload.courseTitle}". Certificate: ${code}`;
  await saveNotification("COURSE_COMPLETED", payload, message);
  console.log(`[CERTIFICATE] issued ${code} for enrollment ${payload.enrollmentId}`);
  console.log(`[EMAIL] to ${payload.studentEmail}: ${message}`);
};

const onEnrollmentCancelled = async (payload) => {
  const message = `Enrollment ${payload.enrollmentId} for course ${payload.courseId} was cancelled (by ${payload.cancelledBy}).`;
  const isNew = await saveNotification("ENROLLMENT_CANCELLED", payload, message);
  if (isNew) console.log(`[NOTIFICATION] ${message}`);
};

// Event-ի տեսակից կախված՝ կանչում ենք համապատասխան ֆունկցիան
const handlers = {
  ENROLLMENT_CREATED: onEnrollmentCreated,
  COURSE_COMPLETED: onCourseCompleted,
  ENROLLMENT_CANCELLED: onEnrollmentCancelled,
};

const handleEvent = async (event) => {
  const handler = handlers[event.type];
  if (!handler) {
    console.log(`Unknown event type "${event.type}", ignored`);
    return;
  }
  await handler(event.payload);
};

module.exports = { handleEvent };
