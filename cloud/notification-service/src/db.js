const { Pool } = require("pg");
const { DB } = require("./config");

const pool = new Pool(DB);

// notification-service-ը ունի ԻՐ աղյուսակները. course-api-ի աղյուսակներին չի դիպչում.
const initTables = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS notifications (
      id            SERIAL PRIMARY KEY,
      event_type    VARCHAR(50)  NOT NULL,
      enrollment_id INTEGER      NOT NULL,
      user_id       INTEGER      NOT NULL,
      email         VARCHAR(255),
      message       TEXT         NOT NULL,
      created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
      UNIQUE (event_type, enrollment_id)
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS certificates (
      id               SERIAL PRIMARY KEY,
      enrollment_id    INTEGER      NOT NULL UNIQUE,
      user_id          INTEGER      NOT NULL,
      course_id        INTEGER      NOT NULL,
      student_name     VARCHAR(255),
      course_title     VARCHAR(255),
      certificate_code VARCHAR(64)  NOT NULL UNIQUE,
      issued_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
    );
  `);
};

module.exports = { pool, initTables };
