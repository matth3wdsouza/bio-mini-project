const express = require('express');
const path    = require('path');
const app     = express();
const PORT    = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, '..', 'dashboard', 'public')));

app.get('/',          (req, res) => res.sendFile(path.join(__dirname, '..', 'dashboard', 'views', 'discovery.html')));
app.get('/discovery', (req, res) => res.sendFile(path.join(__dirname, '..', 'dashboard', 'views', 'discovery.html')));
app.get('/genomics',  (req, res) => res.sendFile(path.join(__dirname, '..', 'dashboard', 'views', 'genomics.html')));

app.listen(PORT, () => {
  console.log(`\n  Drug Discovery Explorer v2`);
  console.log(`  ───────────────────────────────────`);
  console.log(`  Drug Discovery:        http://localhost:${PORT}/discovery`);
  console.log(`  Personalized Genomics: http://localhost:${PORT}/genomics`);
  console.log(`  Press Ctrl+C to stop\n`);
});
