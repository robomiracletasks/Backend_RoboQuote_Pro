import mongoose from "mongoose";
import User from "./models/User.js";
import dotenv from "dotenv";

dotenv.config();

const run = async () => {
  try {
    const uri = process.env.MONGODB_URI;
    console.log("Connecting to database...");
    await mongoose.connect(uri);
    const user = await User.findOne({ name: "SASIVARANA" });
    if (user) {
      user.password = "adminpassword";
      await user.save();
      console.log("Password updated successfully for SASIVARANA!");
    } else {
      console.log("SASIVARANA user not found!");
    }
  } catch (error) {
    console.error("Error:", error);
  } finally {
    await mongoose.disconnect();
  }
};

run();
