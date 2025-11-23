const functions = require("firebase-functions");
const admin = require("firebase-admin");
const cors = require("cors")({ origin: true });

admin.initializeApp();

// --- Function to initialize karl@gmail.com as admin ---
exports.initializeAdmin = functions.https.onRequest((req, res) => {
  cors(req, res, async () => {
    try {
      // Find karl@gmail.com user
      const user = await admin.auth().getUserByEmail("karl@gmail.com");
      
      // Set admin claim
      await admin.auth().setCustomUserClaims(user.uid, { admin: true });
      
      res.status(200).send({ message: "Karl initialized as admin successfully" });
    } catch (error) {
      console.error("Error initializing admin:", error);
      res.status(500).send({ error: "Error initializing admin", details: error.message });
    }
  });
});

// --- New, corrected function to get all users ---
exports.getAllUsers = functions.https.onRequest((req, res) => {
  cors(req, res, async () => {
    try {
      // Verify the user's ID token
      const idToken = req.headers.authorization?.split("Bearer ")[1];
      if (!idToken) {
        res.status(401).send({ error: "Unauthorized" });
        return;
      }
      const decodedToken = await admin.auth().verifyIdToken(idToken);

      // Check if the user is an admin
      if (decodedToken.admin !== true) {
        res.status(403).send({ error: "Permission denied" });
        return;
      }

      // If admin, fetch the list of users
      const userRecords = await admin.auth().listUsers(1000);
      const users = userRecords.users.map((user) => ({
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || "N/A",
        customClaims: user.customClaims,
      }));

      res.status(200).send({ users: users });
    } catch (error) {
      console.error("Error in getAllUsers:", error);
      res.status(500).send({ error: "Internal server error", details: error.message });
    }
  });
});

// --- New, corrected function to update a user's role ---
exports.updateUserRole = functions.https.onRequest((req, res) => {
  cors(req, res, async () => {
    try {
      // Verify the user's ID token
      const idToken = req.headers.authorization?.split("Bearer ")[1];
      if (!idToken) {
        res.status(401).send({ error: "Unauthorized" });
        return;
      }
      const decodedToken = await admin.auth().verifyIdToken(idToken);

      // Check if the calling user is an admin
      if (decodedToken.admin !== true) {
        res.status(403).send({ error: "Permission denied" });
        return;
      }

      // Get the UID and new role from the request body
      const { uid, role } = req.body.data;
      if (!uid || !role) {
        res.status(400).send({ error: "Missing uid or role in request body" });
        return;
      }

      // Prevent removing admin rights from karl@gmail.com
      const targetUser = await admin.auth().getUser(uid);
      if (targetUser.email === "karl@gmail.com" && role !== "admin") {
        res.status(403).send({ error: "Cannot remove admin rights from karl@gmail.com" });
        return;
      }

      // Set the custom claim for the target user
      const newClaims = role === "admin" ? { admin: true } : {};
      await admin.auth().setCustomUserClaims(uid, newClaims);

      // Force token refresh by revoking refresh tokens
      await admin.auth().revokeRefreshTokens(uid);

      res.status(200).send({ 
        message: `Success! User ${targetUser.email} has been made a(n) ${role}.`,
        tokenRefreshRequired: true
      });
    } catch (error) {
      console.error("Error in updateUserRole:", error);
      res.status(500).send({ error: "Internal server error", details: error.message });
    }
  });
});
