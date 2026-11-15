const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
    name: {
        type:String,
        required:true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    password: {
        type:String,
        required: true
    },
    phone: {
        type: String,
        default: ""
    },
    location: {
        type: String,
        default: ""
    },
    dateOfBirth: {
        type: String,
        default: ""
    },
    isEmailVerified: {
        type: Boolean,
        default: true  // true for existing users created before this feature
    }
}, {    
    timestamps: true
});

const User = mongoose.model("User",userSchema);
module.exports = User;