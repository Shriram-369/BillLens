const cloudinary = require('cloudinary').v2;

const isCloudinaryConfigured = () => {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } =
    process.env;
  return (
    CLOUDINARY_CLOUD_NAME &&
    CLOUDINARY_API_KEY &&
    CLOUDINARY_API_SECRET &&
    !CLOUDINARY_CLOUD_NAME.includes('YOUR_') &&
    !CLOUDINARY_API_KEY.includes('YOUR_') &&
    !CLOUDINARY_API_SECRET.includes('YOUR_')
  );
};

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

const uploadPrivateToCloudinary = async (filePath, sessionId) => {
  if (!isCloudinaryConfigured()) {
    return null;
  }
  const result = await cloudinary.uploader.upload(filePath, {
    folder: `billlens/audits/${sessionId}`,
    resource_type: 'auto',
    type: 'authenticated',
  });
  return { url: result.secure_url, publicId: result.public_id, resourceType: result.resource_type };
};

module.exports = {
  cloudinary,
  isCloudinaryConfigured,
  uploadPrivateToCloudinary,
};
