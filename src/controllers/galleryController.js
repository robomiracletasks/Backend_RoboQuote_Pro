import Gallery from "../models/Gallery.js";
import { config } from "../config/env.js";
import { googleDriveService } from "../services/googleDriveService.js";
import asyncHandler from "express-async-handler";

// Upload Image
export const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error("No file provided");
  }

  const uploadResult = await googleDriveService.uploadImage(
    req.file.buffer,
    req.file.mimetype,
    req.file.originalname
  );

  const newImage = new Gallery({
    imageName: req.file.originalname,
    imageUrl: uploadResult.imageUrl,
    driveFileId: uploadResult.fileId,
    imagePath: "google_drive", // Legacy field
  });

  await newImage.save();

  res.status(201).json(newImage);
});

// Get All Images
export const getGalleryImages = asyncHandler(async (req, res) => {
  const images = await Gallery.find().sort({ uploadedAt: -1 });
  res.status(200).json(images);
});

// Delete Image
export const deleteGalleryImage = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const image = await Gallery.findById(id);

  if (!image) {
    res.status(404);
    throw new Error("Image not found");
  }

  // Delete file from Google Drive
  if (image.driveFileId) {
    await googleDriveService.deleteImage(image.driveFileId);
  }

  // Delete from DB
  await Gallery.findByIdAndDelete(id);

  res.status(200).json({ message: "Image deleted successfully" });
});
