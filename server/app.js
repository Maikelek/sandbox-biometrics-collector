const express = require('express');
const cors = require("cors");
const session = require('express-session');

require("dotenv").config();

if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET is not set");
}

const isProduction = process.env.NODE_ENV === 'production';
const clientOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:3000")
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

const app = express();

if (isProduction) {
  app.set('trust proxy', 1);
}

app.use(cors({
  origin: clientOrigins,
  methods: ["GET", "POST", "PUT", "DELETE"],
  credentials: true
}));

app.use(
  session({
    name: "sbc.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : isProduction,
      maxAge: 24 * 60 * 60 * 1000
    }
  })
);

const biometricsRouter = require('./routes/biometricsRouter');
app.use('/biometrics', biometricsRouter);

app.use(express.json({ limit: '200kb' }));

app.get("/", (req, res) => {
  return res.json("Backend server");
});

app.use('/register', require('./routes/registerRouter'));
app.use('/auth', require('./routes/authRouter'));
app.use('/problem', require('./routes/problemRouter'));
app.use('/code', require('./routes/codeRouter'));
app.use('/reset-password', require('./routes/resetPasswordRouter'));
app.use('/supervision', require('./routes/supervisionRouter'));
app.use('/admin', require('./routes/adminRouter'));

app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: "Request is too large" });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: "Invalid JSON" });
  }
  console.error("Unhandled error:", err);
  if (res.headersSent) return next(err);
  res.status(500).json({ message: "Internal server error" });
});

if (!process.env.NODE_TEST_CONTEXT) {
  const db = require('./db');
  const { startWorker } = require('./biometrics/worker');
  db.getConnection((err, connection) => {
    if (err) {
      console.error("Typing sample worker not started:", err);
      return;
    }
    connection.release();
    startWorker();
  });
}

app.listen(process.env.PORT, () => {
  console.log("Backend is on port " + process.env.PORT);
});
