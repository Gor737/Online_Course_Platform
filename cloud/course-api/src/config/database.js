const { DB } = require("./env");
const Sequelize = require("sequelize");
const { escapeIdentifier } = require('pg');

// SQL հարցումների log-երը միացնել միայն DB_LOGGING=true դեպքում (որ kubectl logs-ը մաքուր լինի)
const logging = process.env.DB_LOGGING === "true" ? console.log : false;

const adminSequelize = new Sequelize(DB.DEFAULT_NAME, DB.USER, DB.PASSWORD, {
  host: DB.HOST,
  port: DB.PORT,
  dialect: DB.DIALECT,
  logging,
});
const sequelize = new Sequelize(DB.NAME, DB.USER, DB.PASSWORD, {
  host: DB.HOST,
  port: DB.PORT,
  dialect: DB.DIALECT,
  logging,
});

const ensureDatabaseExists = async () => {
  try {
    const [rows] = await adminSequelize.query(
      `SELECT * FROM pg_database WHERE datname = $1`,
      {
        bind: [DB.NAME]
      },
    );
    if (!rows.length) {
      console.log(`Database doesnt exist: Creating...`);
      const db_name = escapeIdentifier(DB.NAME);
      await adminSequelize.query(`CREATE DATABASE ${db_name}`);
    }
    console.log("Database exists.");
  } catch (err) {
    console.error("Unable to connect to the database:", err);
    throw err;
  }
};

module.exports = { sequelize, ensureDatabaseExists };
