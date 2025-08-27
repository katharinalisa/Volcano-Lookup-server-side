var express = require('express');
var router = express.Router();
const jwt = require('jsonwebtoken');
const authorization = require("../middleware/authorization");

const bcrypt = require('bcrypt');
const JWT_SECRET = process.env.JWT_SECRET;

router.get('/', function(req, res, next) {
  res.send('respond with a resource');
});


// POST user login
router.post('/login', function(req, res, next) {
  const email = req.body.email;
  const password = req.body.password;
  if (!email || !password) {
    res.status(400).json({
      error: true,
      message: "Request body incomplete - email and password needed"
    });
    return;
  }
  const queryUsers = req.db.from("user").select("*").where("email", "=", email);
  queryUsers
    .then(users => {
      if (users.length === 0) {
        throw new Error("User does not exist");
      }

      const user = users[0];
      return bcrypt.compare(password, user.hash);
    })
    .then(match => {
    if (!match) {
      const error = new Error("Unauthorized");
      error.status = 401;
      throw error;
    }
      const expires_in = 60 * 60 * 24;
      const exp = Math.floor(Date.now() / 1000) + expires_in;
      const token = jwt.sign({ email, exp }, process.env.JWT_SECRET);

      res.status(200).json({
        token,
        token_type: "Bearer",
        expires_in
      });
    })

    .catch(e => {
      const authHeader = req.headers.authorization;
    
      if (!authHeader) {
        return res.status(401).json({ error: true, message: "Unauthorized" });
      }
      if (!authHeader.includes("Bearer ")) {
        return res.status(401).json({ error: true, message: "Authorization header is malformed" });
      }
    })
});


// POST user register
router.post('/register', function (req, res, next) {
  const email = req.body.email;
  const password = req.body.password;

  if (!email || !password) {
    res.status(400).json({
      error: true,
      message: "Request body incomplete - email and password needed"
    });
    return;
  }

  const queryUsers = req.db.from("user").select("*").where("email", "=", email);
  queryUsers.then(users => {
    if (users.length > 0) {
      throw new Error("User already exists");
    }

    const saltRounds = 10;
    const hash = bcrypt.hashSync(password, saltRounds);
    return req.db.from("user").insert({ email, hash });
  })
.then(() => {
   res.status(201).json({ success: true, message: "User created" });
})
  .catch(e => {
    res.status(500).json({ success: false, message: e.message });
  });
});



// GET user profile
router.get('/:email/profile', authorization, async (req, res) => {
  try {
    const email = req.params.email;

    if (!("authorization" in req.headers)) {
      const userProfile = await req.db.from("user").select("email", "firstName", "lastName").where("email", "=", email).first();

      if (!userProfile) {
        return res.status(404).json({ error: true, message: "Not Found" });
      }

      return res.status(200).json(userProfile);
    }

    const userProfile = await req.db.from("user").select("email", "firstName", "lastName", "dob", "address").where("email", "=", email).first();

    if (!userProfile) {
      return res.status(404).json({ error: true, message: "Not Found" });
    }

    res.status(200).json(userProfile);
  } catch (error) {
    console.error("Error retrieving user profile:", error);
    res.status(500).json({ error: true, message: "Internal server error" });
  }
});



// PUT update profile
router.put('/:email/profile', authorization, async (req, res) => {
    const { firstName, lastName, dob, address } = req.body;
    const email = req.params.email;
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

    const isValidDate = (dateString) => {
      const date = new Date(dateString);
      return date instanceof Date && !isNaN(date) && dateString === date.toISOString().split('T')[0];
    };

    if (!req.user) {
      return res.status(401).json({ error: true, message: 'Unauthorized' });
    }
    if (req.user.email !== email) {
      return res.status(403).json({ error: true, message: 'Forbidden' });
    }
    if (!firstName || !lastName || !dob || !address) {
      return res.status(400).json({ error: true, message: 'Request body incomplete: firstName, lastName, dob and address are required.' });
    }
    if (typeof firstName !== 'string' || typeof lastName !== 'string' || typeof address !== 'string') {
      return res.status(400).json({ error: true, message: 'Request body invalid: firstName, lastName and address must be strings only.' });
    }
    if (!dateRegex.test(dob) || !isValidDate(dob)) {
      return res.status(400).json({ error: true, message: 'Invalid input: dob must be a real date in format YYYY-MM-DD.' });
    }
    if (new Date(dob) > new Date()) {
      return res.status(400).json({ error: true, message: 'Invalid input: dob must be a date in the past.' });
    }
    
    const filter = { email };
    const updateData = { firstName, lastName, dob, address };
    const userData = { email, firstName, lastName, dob, address };

    req.db('user')
      .where(filter)
      .update(updateData)
      .then(_ => {
        res.status(200).json(userData);
        console.log(`successfully updated:`, JSON.stringify(filter));
      })
      
      .catch(error => {
        return res.status(401).json({ error: true, message: 'Unauthorized' });
    });
});

module.exports = router;
