import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";

const connectdb = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      maxPoolSize: 50,
      minPoolSize: 5,
      serverSelectionTimeoutMS: 5000,
    });
    console.log("database connected successfully ✅🚀");
  } catch (error) {
    console.error("error failed to connect database", error);
    process.exit(1);
  }
};

export default connectdb;
