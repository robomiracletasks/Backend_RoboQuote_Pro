import Product from "../models/Product.js";
import { googleDriveService } from "../services/googleDriveService.js";
import asyncHandler from "express-async-handler";

export const createProduct = asyncHandler(async (req, res) => {
  const productData = { ...req.body };

  if (req.body["features[]"]) {
    productData.features = req.body["features[]"];
    delete productData["features[]"];
  } else if (typeof req.body.features === "string") {
    try {
      productData.features = JSON.parse(req.body.features);
    } catch (e) {
      productData.features = req.body.features.split(",").map((f) => f.trim());
    }
  }

  if (req.file) {
    const uploadResult = await googleDriveService.uploadImage(
      req.file.buffer,
      req.file.mimetype,
      req.file.originalname
    );
    productData.productImage = uploadResult.imageUrl;
    productData.driveFileId = uploadResult.fileId;
  }

  const product = await Product.create(productData);
  res.status(201).json(product);
});

export const getAllProducts = asyncHandler(async (req, res) => {
  const products = await Product.find({ active: true }).sort({
    createdAt: -1,
  });
  res.status(200).json(products);
});

export const getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    res.status(404);
    throw new Error("Product not found");
  }

  res.status(200).json(product);
});

export const updateProduct = asyncHandler(async (req, res) => {
  const productData = { ...req.body };

  if (req.body["features[]"]) {
    productData.features = req.body["features[]"];
    delete productData["features[]"];
  } else if (typeof req.body.features === "string") {
    try {
      productData.features = JSON.parse(req.body.features);
    } catch (e) {
      productData.features = req.body.features.split(",").map((f) => f.trim());
    }
  }

  if (req.file) {
    const oldProduct = await Product.findById(req.params.id);
    if (oldProduct && oldProduct.driveFileId) {
      await googleDriveService.deleteImage(oldProduct.driveFileId);
    }
    
    const uploadResult = await googleDriveService.uploadImage(
      req.file.buffer,
      req.file.mimetype,
      req.file.originalname
    );
    productData.productImage = uploadResult.imageUrl;
    productData.driveFileId = uploadResult.fileId;
  }

  const product = await Product.findByIdAndUpdate(
    req.params.id,
    productData,
    {
      new: true,
      runValidators: true,
    },
  );

  if (!product) {
    res.status(404);
    throw new Error("Product not found");
  }

  res.status(200).json(product);
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    res.status(404);
    throw new Error("Product not found");
  }

  if (product.driveFileId) {
    await googleDriveService.deleteImage(product.driveFileId);
  }

  await Product.findByIdAndDelete(req.params.id);

  res.status(200).json({ message: "Product deleted successfully" });
});
