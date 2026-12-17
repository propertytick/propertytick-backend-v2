const crypto = require('crypto');
const Otp = require('../models/Otp');
const logger = require('../utils/logger');
const { HTTP_STATUS } = require('../config/constants');
const { sendOtpSms: sendWebTechOtpSms } = require('../utils/smsService');

const OTP_TTL_MINUTES = Number(process.env.OTP_TTL_MINUTES) || 10;
const OTP_TTL_MS = OTP_TTL_MINUTES * 60 * 1000; // 10 minutes
const OTP_LENGTH = 6;

const IS_DEMO_MODE = process.env.DEMO_MODE === 'true';

/**
 * Generate cryptographically secure OTP
 */
const generateOtp = () => {
  if (IS_DEMO_MODE) return '123456';

  const digits = '0123456789';
  let otp = '';
  const bytes = crypto.randomBytes(OTP_LENGTH);
  for (let i = 0; i < OTP_LENGTH; i++) {
    otp += digits[bytes[i] % 10];
  }
  return otp;
};

const hashOtp = (otp) => crypto.createHash('sha256').update(otp).digest('hex');

/**
 * Send OTP via WebTechSolution SMPP API (PRTICK)
 */
const sendOtpSms = async (phone, otp) => {
  if (IS_DEMO_MODE) {
    logger.info(`🧪 [DEMO MODE] OTP for ${phone}: ${otp}`);
    return { success: true, dev: true };
  }

  if (process.env.NODE_ENV === 'development') {
    logger.info(`🧪 [DEV] OTP for ${phone}: ${otp}`);
    return { success: true, dev: true };
  }

  try {
    const sent = await sendWebTechOtpSms(phone, otp);
    if (!sent) {
      throw new Error('WebTechSolution SMS API returned false');
    }
    return { success: true };
  } catch (err) {
    logger.error(`OTP SMS failed for ${phone}: ${err.message}`);
    throw new Error('OTP send failed. Please try again.');
  }
};

/**
 * Create and send OTP
 */
const createAndSendOtp = async (phone, purpose = 'login', meta = {}) => {
  // Rate limit: max 5 OTPs per 15 min
  const recentCount = await Otp.countDocuments({
    phone,
    createdAt: { $gte: new Date(Date.now() - 15 * 60 * 1000) },
  });
  if (recentCount >= 5) {
    const error = new Error('Too many OTP requests. Try again after 15 minutes.');
    error.statusCode = HTTP_STATUS.TOO_MANY;
    throw error;
  }

  // Invalidate previous unused OTPs for same phone+purpose
  await Otp.updateMany({ phone, purpose, isUsed: false }, { isUsed: true });

  const otp = generateOtp();
  const otpHash = hashOtp(otp);

  await Otp.create({
    phone,
    otpHash,
    purpose,
    meta,
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  });

  await sendOtpSms(phone, otp);

  return { success: true, expiresIn: OTP_TTL_MS / 1000 };
};

/**
 * Verify OTP — returns the OTP doc if valid
 */
const verifyOtp = async (phone, otp, purpose) => {
  const doc = await Otp.findOne({
    phone,
    purpose,
    isUsed: false,
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });

  if (!doc) {
    const error = new Error('OTP expired or not found. Please request a new one.');
    error.statusCode = HTTP_STATUS.BAD_REQUEST;
    throw error;
  }

  if (doc.attempts >= doc.maxAttempts) {
    doc.isUsed = true;
    await doc.save();
    const error = new Error('Maximum attempts exceeded. Request a new OTP.');
    error.statusCode = HTTP_STATUS.TOO_MANY;
    throw error;
  }

  const incomingHash = hashOtp(otp);
  if (incomingHash !== doc.otpHash) {
    doc.attempts += 1;
    await doc.save();
    const error = new Error(`Invalid OTP. ${doc.maxAttempts - doc.attempts} attempts left.`);
    error.statusCode = HTTP_STATUS.BAD_REQUEST;
    throw error;
  }

  doc.isUsed = true;
  await doc.save();
  return doc;
};

module.exports = { generateOtp, createAndSendOtp, verifyOtp };