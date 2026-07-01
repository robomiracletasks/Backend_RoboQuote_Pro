import express from "express";
import {
  uploadImage,
  getGalleryImages,
  deleteGalleryImage,
} from "../controllers/galleryController.js";
import { protect } from "../middleware/authMiddleware.js";
import { upload } from "../middleware/uploadMiddleware.js";

const router = express.Router();

router.post("/upload", [protect, upload.single("image")], uploadImage);
router.get("/", protect, getGalleryImages);
router.delete("/:id", protect, deleteGalleryImage);

export default router;
