// ─── backend/models/User.js ───────────────────────────────────────────────────
// Defines the User database model: the shape of user documents in MongoDB,
// password hashing logic, and password comparison for login.
//
// WHAT IS A MONGOOSE MODEL?
//   Mongoose is a library that sits between your code and MongoDB.
//   A "model" is a class that represents a MongoDB collection.
//   You use it to create, read, update, and delete documents.
//   mongoose.model('User', userSchema) → creates the "users" collection automatically.
//
// USED BY:
//   backend/controllers/authController.js → User.create(), User.findOne()
//   backend/middleware/auth.js            → User.findById()
//
// HOW PASSWORDS ARE HANDLED:
//   NEVER stored as plain text.
//   1. User registers → password arrives as "mypassword"
//   2. pre-save hook runs → bcrypt hashes it → stored as "$2b$12$xKJ..."
//   3. User logs in → comparePassword() is called
//   4. bcrypt.compare("mypassword", "$2b$12$xKJ...") → true or false
//   bcrypt CANNOT be reversed — you can never get the original password back
// ──────────────────────────────────────────────────────────────────────────────

const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs'); // bcrypt library for hashing passwords

// ─── Schema ───────────────────────────────────────────────────────────────────
// A schema defines the structure and rules for documents in this collection.
// Think of it as a blueprint — every user document must follow this shape.
const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'], // second item is the error message if missing
      trim: true,    // removes leading/trailing whitespace before saving
      minlength: 2,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,      // MongoDB creates a unique index — no two users can share an email
      lowercase: true,   // always stored as lowercase (so "User@Email.com" = "user@email.com")
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 6,
      // select: false means this field is EXCLUDED from query results by default.
      // If you do User.findOne({ email }), the password hash is NOT returned.
      // This prevents accidentally leaking the hash to the frontend.
      // To explicitly include it: User.findOne({ email }).select('+password')
      // (done in authController.js login() because we need it to compare passwords)
      select: false,
    },
  },
  {
    // timestamps: true tells Mongoose to automatically manage two fields:
    //   createdAt → set once when the document is first created
    //   updatedAt → updated every time the document is saved
    // You never set these manually.
    timestamps: true,
  }
);

// ─── Pre-save hook: password hashing ─────────────────────────────────────────
// A "hook" (also called "middleware" in Mongoose) runs automatically at a
// specific point in the document's lifecycle. "pre('save')" = before saving.
//
// WHY USE A HOOK instead of hashing in the controller?
//   It guarantees hashing happens regardless of WHERE in the code you save a user.
//   If you add another place that creates users, you don't have to remember to hash.
//
// NOTE: We use a regular function (not arrow function) because we need `this`
// to refer to the document being saved. Arrow functions don't have their own `this`.
userSchema.pre('save', async function (next) {
  // Only hash if the password field was actually changed.
  // Without this check, every time you update the user's email or username,
  // the password would be re-hashed (causing login to fail).
  if (!this.isModified('password')) return next();

  // bcrypt.hash(plaintext, saltRounds)
  // saltRounds = 12: bcrypt internally generates a random salt and runs 2^12 (4096) iterations.
  // Higher number = more secure but slower. 12 is considered safe (takes ~150ms).
  // The salt is embedded in the resulting hash string, so bcrypt.compare() knows how to verify it.
  this.password = await bcrypt.hash(this.password, 12);

  next(); // tell Mongoose to continue with the actual database write
});

// ─── Instance method: comparePassword ────────────────────────────────────────
// Adds a method to every user document, so you can call:
//   user.comparePassword('the plain password the user typed')
//
// USED IN:
//   backend/controllers/authController.js → login() function
//
// HOW BCRYPT COMPARISON WORKS:
//   bcrypt.compare() does NOT decrypt the stored hash.
//   It hashes the plain password the same way (using the embedded salt)
//   and checks if the two hashes match.
//   This is why bcrypt is secure — the original password is never recoverable.
userSchema.methods.comparePassword = async function (plainPassword) {
  // bcrypt.compare(plain, hash) → true if match, false if not
  // this.password is the hashed password stored in the database
  return bcrypt.compare(plainPassword, this.password);
};

// Create and export the model.
// 'User' is the model name → MongoDB will use collection name "users" (lowercase + plural).
// Any file that does: const User = require('./models/User')
// gets this class and can do: User.find(), User.create(), User.findOne(), etc.
module.exports = mongoose.model('User', userSchema);
