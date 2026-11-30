import mongoose from "mongoose";
import config from "../config";

export const connectDatabase = async (): Promise<void> => {
  if (!config.mongoUri) {
    throw new Error("MONGODB_URI is not defined in environment variables");
  }

  const dbinfo = await mongoose.connect(config.mongoUri);
  console.log(`Database connection successful: ${dbinfo.connection.host}`);

  // Replace old users.fullName_text index if it used default language_override ("language")
  if (dbinfo.connection.db) {
    try {
      const usersCollection = dbinfo.connection.db.collection("users");
      const indexes = await usersCollection.indexes();
      const oldTextIndex = indexes.find(
        (idx) => idx.name === "fullName_text" && idx.language_override !== "textSearchLanguage",
      );
      if (oldTextIndex) {
        await usersCollection.dropIndex("fullName_text");
        console.log("Dropped old fullName_text index; Mongoose will recreate with language_override=textSearchLanguage");
      }
    } catch {
      // Collection may not exist yet on fresh DB
    }
  }
};
