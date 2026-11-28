const app = require('./app');
const port = process.env.PORT || 3003;   // approvals uses 3002, so insights uses 3003

app.listen(port, () => {
  console.log(`insights on http://localhost:${port}`);
});