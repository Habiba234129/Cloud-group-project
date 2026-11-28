// local run only: npm run dev -w services/identity
const app = require('./app');
const port = process.env.PORT || 3001;
app.listen(port, () => console.log(`identity on http://localhost:${port}`));
