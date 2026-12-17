const axios = require('axios');

/**
 * WebTechSolution SMPP API se Indian mobile number par SMS/OTP bhejne ka function
 */
const sendSms = async (to, message, templateId = process.env.SMS_OTP_TEMPLATE_ID) => {
  const apiKey = process.env.SMS_API_KEY;
  const senderId = process.env.SMS_SENDER_ID || 'PRTICK';

  if (!apiKey) {
    console.warn('SMS sending skipped: SMS_API_KEY is not configured.');
    return false;
  }

  if (!templateId) {
    console.warn('SMS sending skipped: SMS_OTP_TEMPLATE_ID is missing.');
    return false;
  }

  // Indian mobile number ko 10 digits mein normalize karein
  let cleanNumber = String(to || '').replace(/\D/g, '');
  if (cleanNumber.startsWith('91') && cleanNumber.length > 10) {
    cleanNumber = cleanNumber.slice(2);
  }

  if (cleanNumber.length !== 10) {
    console.warn('Invalid Indian mobile number:', to);
    return false;
  }

  const url = 'http://smpp.webtechsolution.co/http-tokenkeyapi.php';

  try {
    const response = await axios.get(url, {
      params: {
        'authentic-key': apiKey,
        senderid: senderId,
        route: 1,
        number: cleanNumber,
        message: message,
        templateid: templateId,
      },
      timeout: 10000,
    });

    console.log(
      `SMS API called for ${cleanNumber}. Status: ${response.status}. Response:`,
      response.data
    );

    return response.status === 200;
  } catch (error) {
    console.error('SMS API invocation failed:', error.message);
    return false;
  }
};

/**
 * 6-digit OTP bhejne ka helper function
 */
const sendOtpSms = async (mobile, otp) => {
  const message = `${otp} is the OTP for login at Property Tick\nOTP is valid for 10 minutes.\nDo not share it with anyone.\nProperty Tick Team\nAssociated with Prilixa`;
  return sendSms(mobile, message, process.env.SMS_OTP_TEMPLATE_ID);
};

module.exports = { sendSms, sendOtpSms };