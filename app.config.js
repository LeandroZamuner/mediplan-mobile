// Lee app.json y agrega la configuración de Firebase (avisos push) solo si el archivo google-services.json está presente:
// así el proyecto compila igual sin él (sin push), y con él el APK recibe los avisos de Firebase Cloud Messaging.
const fs = require("fs");
const path = require("path");

module.exports = ({ config }) => {
  const file = path.join(__dirname, "google-services.json");
  if (!fs.existsSync(file)) return config;
  return { ...config, android: { ...config.android, googleServicesFile: "./google-services.json" } };
};
