import jwt from "jsonwebtoken";
import User from "../models/user.model.js";

export const authenticate = async (req, res, next) => {
  const [scheme, token] = req.headers.authorization?.split(" ") ?? [];

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Access Denied. No token found." });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
  if (typeof decoded?._id !== "string" || !/^[a-f\d]{24}$/i.test(decoded._id)) {
    return res.status(401).json({ error: "Invalid token" });
  }

  // Apply approvals and revocations even to previously issued tokens.
  const user = await User.findById(decoded._id).select("role").lean();
  if (!user) return res.status(401).json({ error: "Account not found" });
  req.user = user;
  next();
};
