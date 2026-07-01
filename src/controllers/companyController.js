import Company from "../models/Company.js";
import BankDetails from "../models/BankDetails.js";
import Terms from "../models/Terms.js";
import TeamMember from "../models/TeamMember.js";
import { config } from "../config/env.js";
import { googleDriveService } from "../services/googleDriveService.js";


export const getCompanyDetails = async (req, res, next) => {
  try {
    let company = await Company.findOne();

    if (!company) {
      company = await Company.create(config.defaults.company);
    }

    res.status(200).json(company);
  } catch (error) {
    next(error);
  }
};

export const updateCompanyDetails = async (req, res, next) => {
  try {
    const updateData = { ...req.body };
    let company = await Company.findOne();

    if (req.file) {
      if (company && company.logoDriveFileId) {
        await googleDriveService.deleteImage(company.logoDriveFileId);
      }
      const uploadResult = await googleDriveService.uploadImage(
        req.file.buffer,
        req.file.mimetype,
        req.file.originalname
      );
      updateData.logo = uploadResult.imageUrl;
      updateData.logoDriveFileId = uploadResult.fileId;
    }

    if (updateData.customPages) {
      if (typeof updateData.customPages === "string") {
        try {
          updateData.customPages = JSON.parse(updateData.customPages);
        } catch (e) {
          delete updateData.customPages;
        }
      }
    }

    if (!company) {
      company = await Company.create(updateData);
    } else {
      company = await Company.findByIdAndUpdate(company._id, updateData, {
        new: true,
        runValidators: true,
      });
    }

    res.status(200).json(company);
  } catch (error) {
    next(error);
  }
};

export const getBankDetails = async (req, res, next) => {
  try {
    let bank = await BankDetails.findOne();

    if (!bank) {
      bank = await BankDetails.create(config.defaults.bank);
    }

    res.status(200).json(bank);
  } catch (error) {
    next(error);
  }
};

export const updateBankDetails = async (req, res, next) => {
  try {
    let bank = await BankDetails.findOne();

    if (!bank) {
      bank = await BankDetails.create(req.body);
    } else {
      bank = await BankDetails.findByIdAndUpdate(bank._id, req.body, {
        new: true,
      });
    }

    res.status(200).json(bank);
  } catch (error) {
    next(error);
  }
};

export const getTerms = async (req, res, next) => {
  try {
    let terms = await Terms.findOne();

    if (!terms) {
      terms = await Terms.create(config.defaults.terms);
    } else {
      // Migrate old points to sellPoints if applicable
      const rawTerms = await Terms.collection.findOne({ _id: terms._id });
      if (rawTerms.points && rawTerms.points.length > 0 && (!terms.sellPoints || terms.sellPoints.length === 0)) {
        terms.sellPoints = rawTerms.points;
        terms.rentPoints = config.defaults.terms.rentPoints || [];
        await terms.save();
      }
    }

    res.status(200).json(terms);
  } catch (error) {
    next(error);
  }
};

export const updateTerms = async (req, res, next) => {
  try {
    let terms = await Terms.findOne();

    if (!terms) {
      terms = await Terms.create(req.body);
    } else {
      terms = await Terms.findByIdAndUpdate(terms._id, req.body, {
        new: true,
      });
    }

    res.status(200).json(terms);
  } catch (error) {
    next(error);
  }
};

export const getTeamMembers = async (req, res, next) => {
  try {
    const team = await TeamMember.find().sort({ order: 1 });
    res.status(200).json(team);
  } catch (error) {
    next(error);
  }
};

export const addTeamMember = async (req, res, next) => {
  try {
    const memberData = { ...req.body };

    if (req.file) {
      const uploadResult = await googleDriveService.uploadImage(
        req.file.buffer,
        req.file.mimetype,
        req.file.originalname
      );
      memberData.photo = uploadResult.imageUrl;
      memberData.driveFileId = uploadResult.fileId;
    }

    const member = await TeamMember.create(memberData);
    res.status(201).json(member);
  } catch (error) {
    next(error);
  }
};

export const updateTeamMember = async (req, res, next) => {
  try {
    const memberData = { ...req.body };

    if (req.file) {
      const oldMember = await TeamMember.findById(req.params.id);
      if (oldMember && oldMember.driveFileId) {
        await googleDriveService.deleteImage(oldMember.driveFileId);
      }
      const uploadResult = await googleDriveService.uploadImage(
        req.file.buffer,
        req.file.mimetype,
        req.file.originalname
      );
      memberData.photo = uploadResult.imageUrl;
      memberData.driveFileId = uploadResult.fileId;
    }

    const member = await TeamMember.findByIdAndUpdate(
      req.params.id,
      memberData,
      {
        new: true,
      },
    );

    if (!member) {
      return res.status(404).json({ message: "Team member not found" });
    }

    res.status(200).json(member);
  } catch (error) {
    next(error);
  }
};

export const deleteTeamMember = async (req, res, next) => {
  try {
    const member = await TeamMember.findById(req.params.id);

    if (!member) {
      return res.status(404).json({ message: "Team member not found" });
    }

    if (member.driveFileId) {
      await googleDriveService.deleteImage(member.driveFileId);
    }

    await TeamMember.findByIdAndDelete(req.params.id);

    res.status(200).json({ message: "Team member deleted" });
  } catch (error) {
    next(error);
  }
};
