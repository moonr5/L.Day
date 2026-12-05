try {
  process.loadEnvFile();
} catch (err) {
  if (err.code !== "ENOENT") throw err;
}

const config = require("./src/config");
const { createApp } = require("./src/app");

const { app } = createApp(config);

if (!config.adminPassword) {
  console.warn("ADMIN_PASSWORD is not set: the /admin panel will refuse all sign-ins.");
}

app.listen(config.port, () => {
  console.log(`L.DAY shop running at http://localhost:${config.port}`);
});
