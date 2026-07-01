import express from "express";
import asyncHandler from "express-async-handler";

const router = express.Router();

router.get("/image/:id", asyncHandler(async (req, res) => {
  const { id } = req.params;
  const url = `https://drive.google.com/uc?export=download&id=${id}`;
  
  try {
    const response = await fetch(url);
    if (!response.ok) {
      res.status(404);
      throw new Error("Image not found on Google Drive");
    }

    const contentType = response.headers.get("content-type");
    res.setHeader("Content-Type", contentType || "image/jpeg");
    res.setHeader("Cache-Control", "public, max-age=31536000"); // Cache for 1 year
    
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    res.send(buffer);
  } catch (error) {
    res.status(500).json({ message: "Error fetching image from Drive" });
  }
}));

export default router;
