import Otp from "../models/otp.model.js";

export const findotp = async (email, purpose) => {
  return await Otp.findOne({ email: email.toLowerCase().trim(), purpose });
};

export const upsertotp = async (email, purpose, otpHash, expiresAt) => {
  return await Otp.findOneAndUpdate(
    { email: email.toLowerCase().trim(), purpose },
    {
      otpHash,
      expiresAt,
      attempts: 0,
      lastSentAt: new Date(),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
};

export const incrementotpattempts = async (id) => {
  return await Otp.findByIdAndUpdate(
    id,
    { $inc: { attempts: 1 } },
    { new: true },
  );
};

export const deleteotp = async (email, purpose) => {
  return await Otp.deleteOne({ email: email.toLowerCase().trim(), purpose });
};
