const winston = require("winston");

const path = require("path");

const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: "YYYY-MM-DD HH:mm:ss",
  }),
  winston.format.printf(({ timestamp, level, message }) => {
    return `${timestamp} ${level}: ${message}`;
  })
);
let winstonLogger;
try {
  winstonLogger = winston.createLogger({
    level: "info",
    format: logFormat,
    transports: [
      new winston.transports.Console(),
      new winston.transports.File({
        filename:
          "C:/Users/AE DERICK/Desktop/nodejs/realestate-backend/logs/combined.log",
      }), // Use absolute path
      new winston.transports.File({
        filename:
          "C:/Users/AE DERICK/Desktop/nodejs/realestate-backend/logs/error.log",
        level: "error",
      }), // Use absolute path
    ],
  });
  winstonLogger.info("Winston logger initialized successfully!");
} catch (err) {
  console.error("Failed to create logger:", err);
  process.exit(1); // Exit if logger can't be created
}

module.exports = winstonLogger;
