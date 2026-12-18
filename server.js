'use strict';
const { createApp } = require('./src/app');

const { app } = createApp({ dbFile: process.env.DB_FILE || './data/nimmmalmit.db' });
const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`nimmmalmit läuft auf http://localhost:${port}`));
