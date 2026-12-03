import user from "../models/user.model.js";

export const finduserbyemail = async (email) => {
  return await user.findOne({ email: email.toLowerCase().trim() });
};

export const finduserbyid = async (id) => {
  return await user.findById(id);
};

export const createuser = async (
  username,
  email,
  hashedpassword,
  isVerified = false,
) => {
  const newuser = new user({
    username,
    email: email.toLowerCase().trim(),
    password: hashedpassword,
    isVerified,
  });
  await newuser.save();
  return newuser;
};

export const updaterefreshtoken = async (userid, refreshtoken) => {
  return await user.findByIdAndUpdate(userid, { refreshtoken });
};

export const updateuserbyid = async (userid, updates) => {
  return await user.findByIdAndUpdate(userid, updates, { new: true });
};
