require('dotenv').config();

var createError = require("http-errors");
var express = require("express");
var path = require("path");
var cookieParser = require("cookie-parser");
var logger = require("morgan");

const options = require("./knexfile.js");
const knex = require("knex")(options);
const cors = require('cors');

var indexRouter = require("./routes/index");
var usersRouter = require("./routes/users");

const swaggerUI = require('swagger-ui-express');
const swaggerDocument = require('./docs/swagger.json');

var app = express();

app.set("views", path.join(__dirname, "views"));
app.set("view engine", "jade");

app.use(logger("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));
app.use(cors());
app.use((req, res, next) => {
req.db = knex;
next();
});


app.use("/", indexRouter);
app.use("/user", usersRouter);
//app.use('/docs', swaggerUI.serve, swaggerUI.setup(swaggerDocument));

app.use('/', swaggerUI.serve);
app.get('/', swaggerUI.setup(swaggerDocument));

app.get("/knex", function (req, res, next) {
  req.db.raw("SELECT VERSION()")
    .then((version) => console.log(version[0][0]))
    .catch((err) => {
      console.log(err);
      throw err;
    });

  res.send("Version Logged successfully");
});

app.use((req, res, next) => {
  res.status(404).json({ error: 'Not Found' });
});

app.use((err, req, res, next) => {
  res.status(err.status || 500).json({
    error: {
      message: err.message
    }
  });
});

app.use(function (err, req, res, next) {

  res.locals.message = err.message;
  res.locals.error = req.app.get("env") === "development" ? err : {};

  res.status(err.status || 500);
  res.render("error");
});

module.exports = app;