import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI;


const app = express();
app.use(cors());
app.use(express.json());

mongoose.connect(MONGODB_URI)
    .then(() => {
        console.log("Connected to MongoDB.");
        app.listen(PORT, () => {
            console.log("App is running on http://localhost:" + PORT + "/");
        });
    })
    .catch((error) => {
        console.error("Failed to connect to MongoDB:", error);
    });


