import { Sequelize } from "sequelize";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

// Всегда загружаем настройки именно из server/.env
const envPath = fileURLToPath(new URL("../../.env", import.meta.url));
const envResult = dotenv.config({ path: envPath });

if (envResult.error) {
  console.error("Не удалось загрузить файл:", envPath);
}

console.log("Настройки подключения к MySQL:", {
  host: process.env.DB_HOST || "127.0.0.1",
  port: process.env.DB_PORT || 3306,
  database: process.env.DB_NAME || "kidsconnect",
  user: process.env.DB_USER || "root",
});

export const sequelize = new Sequelize(
  process.env.DB_NAME || "kidsconnect",
  process.env.DB_USER || "root",
  process.env.DB_PASSWORD || "",
  {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    dialect: "mysql",

    dialectOptions: {
      allowPublicKeyRetrieval: true,
    },

    logging: false,

    define: {
      underscored: false,
      timestamps: true,
    },
  },
);
