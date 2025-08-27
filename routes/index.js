var express = require("express");
var router = express.Router();
const authorization = require("../middleware/authorization");


router.get("/me", function (req, res, next) {
  res.json({
    name: "Katharina Gremer",
    student_number: "n11573015"
  });
});


router.get("/countries", function (req, res, next) {
  req.db
    .from("data")
    .select("country")
    .then((rows) => {
      const countries = [...new Set(rows.map(row => row.country))].sort();
      res.json(countries);
    })
    .catch((err) => {
      console.log(err);
      res.json({ Error: true, Message: "Error in MySQL query" });
    });
});



router.get("/volcanoes", function (req, res, next) {
  const country = req.query.country;
  const populatedWithin = req.query.populatedWithin;
  const invalidCharactersRegex = /['|,.`$<>;[\]]/;

  const fullUrl = req.path + '?' + req.originalUrl.split('?')[1];

  if (!country) {
    return res.status(400).json({ error: true, message: "Country is a required query parameter." });
  }

  if (invalidCharactersRegex.test(country)) {
    return res.status(400).json({ error: true, message: "Invalid query parameter." });
  }

  if (invalidCharactersRegex.test(fullUrl)) {
    return res.status(400).json({ error: true, message: "Invalid query parameter." });
  }
  
  
  let query = req.db.from("data").select("*").where("country", "=", country);

  if (populatedWithin && ['5km'].includes(populatedWithin)) {
    const populationColumn = "population_5km";
    query = query.where(populationColumn, ">", 0);
  }

  if (populatedWithin && ['10km'].includes(populatedWithin)) {
    const populationColumn = "population_10km";
    query = query.where(populationColumn, ">", 0);
  }


  if (populatedWithin && ['30km'].includes(populatedWithin)) {
    const populationColumn = "population_30km";
    query = query.where(populationColumn, ">", 0);
  }

  
  if (populatedWithin && ['100km'].includes(populatedWithin)) {
    const populationColumn = "population_100km";
    query = query.where(populationColumn, ">", 0);
  }

  query.then((rows) => {
    const volcanoesInCountry = rows.map(row => ({
      id: row.id, 
      name: row.name,
      country: row.country, 
      region: row.region,
      subregion: row.subregion
    }));
    res.json(volcanoesInCountry);
  })
  .catch((err) => {
    console.error(err);
    res.status(500).json({ Error: true, Message: "Error in MySQL query" });
  });
});



router.get("/volcano/:id?", async function (req, res, next) {
  const volcanoId = req.params.id;

  if (volcanoId && volcanoId == 0) {
    return res.status(404).json({ error: true, message: "Not Found" });
  }

  const isAuthenticated = req.headers.authorization && req.headers.authorization.startsWith('Bearer ');

  try {
    let query = req.db.from("data").select("*");

    if (volcanoId) {
      query = query.where("id", "=", volcanoId);
    } else {
      return res.status(400).json({ });
    }

    if (isAuthenticated) {
      query = query.select("population_5km", "population_10km", "population_30km", "population_100km");
    }

    const volcanoData = await query.first();

    if (!volcanoData) {
      return res.status(404).json({ error: true, message: `Volcano with ID: ${volcanoId} not found.` });
    }

    const response = {
      id: volcanoData.id,
      name: volcanoData.name,
      country: volcanoData.country,
      region: volcanoData.region,
      subregion: volcanoData.subregion,
      last_eruption: volcanoData.last_eruption,
      summit: volcanoData.summit,
      elevation: volcanoData.elevation,
      latitude: volcanoData.latitude,
      longitude: volcanoData.longitude
    };

    if (isAuthenticated) {
      response.population_5km = volcanoData.population_5km;
      response.population_10km = volcanoData.population_10km;
      response.population_30km = volcanoData.population_30km;
      response.population_100km = volcanoData.population_100km;
    }

    res.json(response);
  } catch (error) {
    console.error(error);
    res.status(500).json({ Error: true, Message: "Server error." });
  }
});



router.post('/volcanoes/update',authorization, (req, res) => {
  if (!req.body.name || !req.body.name || !req.body.summit) {
    res.status(400).json({ message: `Error updating population` });
    console.log(`Error on request body:`, JSON.stringify(req.body));

  } else { 
      const filter = {
  "name": req.body.name,
  "country": req.body.country
  };
      const pop = {
  "summit": req.body.summit
  };
  req.db('data').where(filter).update(pop)
      .then(_ => {
       res.status(201).json({ message: `Successful update ${req.body.name}`});
       console.log(`successful population update:`, JSON.stringify(filter));
    }).catch(error => {
       res.status(500).json({ message: 'Database error - not updated' });
    })
  } 
});




// GET comments
router.get('/comments', async (req, res) => {
  try {
    const comments = await req.db('comments').select('email', 'comment', 'timestamp');
    
    const formattedComments = comments.map(comment => ({
      email: comment.email,
      comment: comment.comment,
      timestamp: new Date(comment.timestamp).toISOString().split('T')[0]
    }));

    res.status(200).json(formattedComments);
  } catch (error) {
    console.error("Error fetching comments:", error);
    res.status(500).json({ error: true, message: "Internal server error" });
  }
});



// Specific comment
router.get('/comments/:id', async (req, res) => {
  const id = req.params.id;

  try {
    const commentData = await req.db('comments').where('id', id).first();

    if (!commentData) {
      return res.status(404).json({ error: true, message: `Comment with ID ${id} not found` });
    }

    const formattedTime = new Date(commentData.timestamp).toISOString().split('T')[0]; 

    const response = {
      id: commentData.id,
      email: commentData.email,
      comment: commentData.comment,
      timestamp: formattedTime
    };

    res.status(200).json(response);
  } catch (error) {
    console.error("Error fetching comment:", error);
    res.status(500).json({ error: true, message: "Internal server error: Failed to fetch comment" });
  }
});


// POST comments
router.post('/comments/:email/post', authorization, (req, res) => {
  const email = req.params.email;
  const comment = req.body.comment;


  if (!comment) {
    return res.status(400).json({
      error: true,
      message: "Request body incomplete: Comment text is required"
    });
  }

  req.db('comments').insert({ email, comment }).returning('id')
    .then(([id]) => {
      res.status(201).json({ message: `Comment successfully submitted. Comment ID: ${id}` });
    })
    .catch(error => {
      console.error("Error submitting comment:", error);
      res.status(500).json({ error: true, message: "Internal server error: Failed to submit comment" });
    });
});



router.put('/comments/:email/:id/update', authorization, async (req, res) => {
  const { email, id } = req.params;
  const { comment } = req.body;

  if (!comment) {
    return res.status(400).json({ error: true, message: "Request body incomplete: Comment text is required" });
  }

  try {
    const existingComment = await req.db('comments').where({ id, email }).first();

    if (!existingComment) {
      return res.status(401).json({ error: true, message: "Comment not found or you are not authorized to update this comment." });
    }

    await req.db('comments').where({ id, email }).update({ comment });

    const updatedComment = await req.db('comments').where({ id }).first();
    updatedComment.timestamp = new Date(updatedComment.timestamp).toISOString().split('T')[0];

    const userData = {
      id: parseInt(updatedComment.id),
      email,
      comment: updatedComment.comment,
      timestamp: updatedComment.timestamp
    };

    res.status(200).json(userData);
  } catch (error) {
    console.error("Error updating comment:", error);
    res.status(500).json({ error: true, message: "Internal server error: Failed to update comment." });
  }
});


// DELETE comments
router.delete('/comments/:email/:id/delete', authorization, async (req, res) => {
  const { email, id } = req.params;

  try {
    const comment = await req.db('comments').where({ id, email }).first();
    if (!comment) {
      return res.status(401).json({ error: true, message: "Comment not found or you are not authorized to delete this comment." });
    }

    await req.db('comments').where({ id, email }).del();

    res.status(200).json({ success: true, message: `Comment with ID: ${id} successfully deleted` });
  } catch (error) {
    console.error("Error deleting comment:", error);
    res.status(500).json({ error: true, message: "Internal server error: Failed to delete comment." });
  }
});


module.exports = router;