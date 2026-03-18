// // models/User.js - User schema for MongoDB
// const mongoose = require('mongoose');

// const userSchema = new mongoose.Schema({
//   name: { type: String, required: true },
//   voterId: { type: String, required: true, unique: true },
//   email: { type: String, required: true, unique: true },
//   password: { type: String, required: true },   // stored as bcrypt hash
//   state: { type: String, required: true },
//   city: { type: String, required: true },
//   role: { type: String, enum: ['admin', 'user'], default: 'user' },
//   votedStatus: { type: Boolean, default: false } // prevents double voting
// });

// module.exports = mongoose.model('User', userSchema);














////////ccccccccccc



// models/User.js — added faceDescriptor field
// const mongoose = require('mongoose');

// const userSchema = new mongoose.Schema({
//   name: { type: String, required: true },
//   voterId: { type: String, required: true, unique: true },
//   email: { type: String, required: true, unique: true },
//   password: { type: String, required: true },
//   state: { type: String, required: true },
//   city: { type: String, required: true },
//   role: { type: String, enum: ['admin', 'user'], default: 'user' },
//   votedStatus: { type: Boolean, default: false },
//   // ── ADDED: stores 128-point face descriptor as array of numbers ──────────
//   faceDescriptor: { type: [Number], default: null }
// });

// module.exports = mongoose.model('User', userSchema);












//wwwwwwwwwwwwwww







const mongoose = require('mongoose');
 
const userSchema = new mongoose.Schema({
  name:           { type: String,   required: true },
  voterId:        { type: String,   required: true, unique: true },
  email:          { type: String,   required: true, unique: true },
  password:       { type: String,   required: true },
  state:          { type: String,   required: true },
  city:           { type: String,   required: true },
  role:           { type: String,   enum: ['admin', 'user'], default: 'user' },
  votedStatus:    { type: Boolean,  default: false },
  // FIX: use Mixed type so mongoose does not strip/coerce the array
  faceDescriptor: { type: mongoose.Schema.Types.Mixed, default: null }
});
 
module.exports = mongoose.model('User', userSchema);
 