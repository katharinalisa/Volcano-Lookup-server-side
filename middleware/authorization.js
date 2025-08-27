const jwt = require('jsonwebtoken');

module.exports = async function (req, res, next) {
    try {
        if (req.params.email) {
        const userProfile = await req.db.from("user").select("email", "firstName", "lastName", "dob", "address").where("email", "=", req.params.email).first();

        if (req.method === 'GET') {
            if (!("authorization" in req.headers)) {
                if (!userProfile || Object.keys(userProfile).length === 0) {
                    return res.status(404).json({ 
                        error: true, 
                        message: "User does not exist",
                    });
                }
                return res.status(200).json({ 
                    email: userProfile.email,
                    firstName: userProfile.firstName,
                    lastName: userProfile.lastName,
                });
            }
        } else if (req.method === 'PUT') {
            if (!("authorization" in req.headers)) {
                if (!userProfile || Object.keys(userProfile).length === 0) {
                    return res.status(404).json({ 
                        error: true, 
                        message: "User does not exist",
                    });
                }
                return res.status(401).json({ 
                    error: true,
                    message: "Authorization header ('Bearer token') not found"
                });
            }
        }

        if (!req.headers.authorization) {
            return res.status(401).json({ error: true, message: "Authorization header ('Bearer token') not found" });
        }
        if (!req.headers.authorization.startsWith("Bearer ")) {
            return res.status(401).json({ error: true, message: "Authorization header is malformed" });
        }
        const token = req.headers.authorization.replace("Bearer ", "");
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            req.user = decoded;

        } catch (e) {
            if (e.name === "JsonWebTokenError") {
                return res.status(401).json({ error: true, message: "Invalid JWT token" });
            } else if (e.name === "TokenExpiredError") {
                return res.status(401).json({ error: true, message: "JWT token has expired" });
            } else {
                return res.status(401).json({ error: true, message: "JWT token error" });
            }
        }
        if (!userProfile || Object.keys(userProfile).length === 0) {
            return res.status(404).json({ 
                error: true, 
                message: "User does not exist",
            });
        }
    }
    next();

    } catch (error) {
        console.error("Error in authorization middleware:", error);
        res.status(500).json({ error: true, message: "Internal shhhhhhhherver error" });
        next(error);
    }
};
